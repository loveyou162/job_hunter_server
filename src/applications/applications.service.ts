import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Application, ApplicationStatus } from './schemas/application.schema';
import { CreateApplicationDto } from './dto/create-application.dto';
import { UpdateApplicationDto } from './dto/update-application.dto';
import { AddInterviewDto } from './dto/add-interview.dto';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class ApplicationsService {
  constructor(
    @InjectModel(Application.name) private applicationModel: Model<Application>,
    private storageService: StorageService,
  ) {}

  async create(userId: string, createDto: CreateApplicationDto): Promise<Application> {
    const createdApplication = new this.applicationModel({
      ...createDto,
      userId: new Types.ObjectId(userId),
      timeline: [
        {
          event: 'Đã nộp đơn ứng tuyển',
          date: new Date(),
          note: 'Hồ sơ đã được gửi đi thành công.',
        },
      ],
    });
    return createdApplication.save();
  }

  async findAll(
    userId: string, 
    status?: string, 
    search?: string, 
    tags?: string
  ): Promise<Application[]> {
    const query: any = { userId: new Types.ObjectId(userId) };
    
    if (status) {
      query.status = status;
    }

    if (search) {
      query.$or = [
        { companyName: { $regex: search, $options: 'i' } },
        { position: { $regex: search, $options: 'i' } },
      ];
    }

    if (tags) {
      const tagArray = tags.split(',');
      query.tags = { $all: tagArray };
    }

    return this.applicationModel.find(query).sort({ createdAt: -1 }).exec();
  }

  async findOne(userId: string, id: string): Promise<Application> {
    const application = await this.applicationModel.findOne({
      _id: new Types.ObjectId(id),
      userId: new Types.ObjectId(userId),
    } as any).exec();

    if (!application) {
      throw new NotFoundException('Không tìm thấy đơn ứng tuyển');
    }
    return application;
  }

  async update(userId: string, id: string, updateDto: UpdateApplicationDto): Promise<Application> {
    const application = await this.findOne(userId, id);

    // Nếu có thay đổi trạng thái, ghi lại vào timeline
    if (updateDto.status && updateDto.status !== application.status) {
      const statusLabels: any = {
        applied: 'Đã nộp',
        interviewing: 'Đang phỏng vấn',
        rejected: 'Đã bị từ chối',
        offer: 'Đã nhận được Offer',
      };

      application.timeline.push({
        event: `Cập nhật trạng thái: ${statusLabels[updateDto.status]}`,
        date: new Date(),
        note: `Trạng thái thay đổi từ "${statusLabels[application.status]}" sang "${statusLabels[updateDto.status]}" (cập nhật từ form).`,
      });
    }

    Object.assign(application, updateDto);
    return application.save();
  }

  async remove(userId: string, id: string): Promise<any> {
    const result = await this.applicationModel.deleteOne({
      _id: new Types.ObjectId(id),
      userId: new Types.ObjectId(userId),
    } as any).exec();

    if (result.deletedCount === 0) {
      throw new NotFoundException('Không tìm thấy đơn ứng tuyển để xóa');
    }
    return { message: 'Đã xóa thành công' };
  }

  async updateStatus(userId: string, id: string, status: ApplicationStatus): Promise<Application> {
    const application = await this.findOne(userId, id);
    
    const oldStatus = application.status;
    application.status = status;

    const statusLabels: any = {
      applied: 'Đã nộp đơn',
      interviewing: 'Đang phỏng vấn',
      rejected: 'Đã bị từ chối',
      offer: 'Đã nhận được Offer',
    };

    application.timeline.push({
      event: `Cập nhật trạng thái: ${statusLabels[status]}`,
      date: new Date(),
      note: `Trạng thái thay đổi từ "${statusLabels[oldStatus]}" sang "${statusLabels[status]}".`,
    });

    return application.save();
  }

  // Phương thức dùng cho Dashboard sau này
  async getStats(userId: string) {
    const stats = await this.applicationModel.aggregate([
      { $match: { userId: new Types.ObjectId(userId) } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    
    return stats.reduce((acc, curr) => {
      acc[curr._id] = curr.count;
      return acc;
    }, {});
  }

  async getAdvancedStats(userId: string) {
    const userObjectId = new Types.ObjectId(userId);

    // 1. Thống kê theo trạng thái (đã có ở getStats nhưng lấy thêm để dùng chung)
    const byStatus = await this.getStats(userId);

    // 2. Số lượng đơn có ít nhất 1 buổi phỏng vấn
    const withInterviews = await this.applicationModel.countDocuments({
      userId: userObjectId,
      'interviews.0': { $exists: true },
    } as any).exec();

    // 3. Thống kê 7 ngày gần nhất (số đơn nộp mỗi ngày)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const weeklyStats = await this.applicationModel.aggregate([
      { 
        $match: { 
          userId: userObjectId,
          appliedDate: { $gte: sevenDaysAgo }
        } 
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$appliedDate' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    return {
      byStatus,
      totalWithInterviews: withInterviews,
      weeklyStats,
    };
  }

  // ─── Document Management ───────────────────────────────────────

  async uploadDocument(
    userId: string,
    applicationId: string,
    file: Express.Multer.File,
    type: 'cv' | 'cover_letter' | 'other' = 'cv',
  ) {
    // Kiểm tra đơn ứng tuyển có thuộc về user không
    const application = await this.findOne(userId, applicationId);

    // Tạo tên file duy nhất trên MinIO
    const objectName = this.storageService.generateObjectName(
      userId,
      file.originalname,
    );

    // Upload lên MinIO
    await this.storageService.uploadFile(objectName, file.buffer, file.mimetype);

    // Lưu thông tin vào DB
    const newDoc = {
      name: file.originalname,
      objectName,
      mimetype: file.mimetype,
      type,
      uploadedAt: new Date(),
    };

    application.documents.push(newDoc as any);
    await application.save();

    return application;
  }

  async getDocumentUrl(
    userId: string,
    applicationId: string,
    documentId: string,
  ): Promise<string> {
    const application = await this.findOne(userId, applicationId);

    const doc = application.documents.find(
      (d: any) => d._id.toString() === documentId,
    );

    if (!doc) {
      throw new NotFoundException('Không tìm thấy tài liệu');
    }

    // Tạo presigned URL có hiệu lực 1 giờ
    return this.storageService.getPresignedUrl(doc.objectName, 3600);
  }

  async deleteDocument(
    userId: string,
    applicationId: string,
    documentId: string,
  ) {
    const application = await this.findOne(userId, applicationId);

    const docIndex = application.documents.findIndex(
      (d: any) => d._id.toString() === documentId,
    );

    if (docIndex === -1) {
      throw new NotFoundException('Không tìm thấy tài liệu');
    }

    const doc = application.documents[docIndex];

    // Xóa khỏi MinIO
    await this.storageService.deleteFile((doc as any).objectName);

    // Xóa khỏi DB
    application.documents.splice(docIndex, 1);
    await application.save();

    return { message: 'Đã xóa tài liệu thành công' };
  }

  // ─── Interview Management ───────────────────────────────────────

  async addInterview(
    userId: string,
    applicationId: string,
    addInterviewDto: AddInterviewDto,
  ): Promise<Application> {
    const application = await this.findOne(userId, applicationId);

    application.interviews.push({
      ...addInterviewDto,
      date: new Date(addInterviewDto.date),
    } as any);

    // Thêm sự kiện vào timeline
    application.timeline.push({
      event: `Lịch phỏng vấn vòng ${addInterviewDto.round}`,
      date: new Date(),
      note: `Buổi phỏng vấn được xếp lịch vào lúc ${new Date(addInterviewDto.date).toLocaleString('vi-VN')}.`,
    });

    // Tự động chuyển trạng thái sang interviewing nếu đang là applied
    if (application.status === 'applied') {
      application.status = 'interviewing';
      application.timeline.push({
        event: 'Tự động cập nhật trạng thái: Đang phỏng vấn',
        date: new Date(),
        note: 'Trạng thái được cập nhật tự động khi thêm lịch phỏng vấn.',
      });
    }

    return application.save();
  }

  async updateInterview(
    userId: string,
    applicationId: string,
    interviewId: string,
    updateInterviewDto: Partial<AddInterviewDto>,
  ): Promise<Application> {
    const application = await this.findOne(userId, applicationId);

    const interview = application.interviews.find(
      (i: any) => i._id.toString() === interviewId,
    );

    if (!interview) {
      throw new NotFoundException('Không tìm thấy lịch phỏng vấn');
    }

    Object.assign(interview, {
      ...updateInterviewDto,
      date: updateInterviewDto.date ? new Date(updateInterviewDto.date) : interview.date,
    });

    return application.save();
  }

  async removeInterview(
    userId: string,
    applicationId: string,
    interviewId: string,
  ): Promise<Application> {
    const application = await this.findOne(userId, applicationId);

    const interviewIndex = application.interviews.findIndex(
      (i: any) => i._id.toString() === interviewId,
    );

    if (interviewIndex === -1) {
      throw new NotFoundException('Không tìm thấy lịch phỏng vấn');
    }

    application.interviews.splice(interviewIndex, 1);
    return application.save();
  }
}
