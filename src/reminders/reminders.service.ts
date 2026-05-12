import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Application } from '../applications/schemas/application.schema';

@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    @InjectModel(Application.name) private applicationModel: Model<Application>,
  ) {}

  /**
   * Chạy mỗi giờ để kiểm tra các buổi phỏng vấn trong vòng 24 giờ tới
   */
  @Cron(CronExpression.EVERY_HOUR)
  async handleInterviewReminders() {
    this.logger.debug('Đang kiểm tra lịch phỏng vấn để nhắc nhở...');

    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // Tìm các đơn ứng tuyển có buổi phỏng vấn trong 24h tới và chưa gửi nhắc nhở
    // Lưu ý: Logic này đơn giản hóa, thực tế cần xử lý kỹ hơn từng buổi phỏng vấn trong mảng interviews
    const applications = await this.applicationModel.find({
      'interviews.date': { $gte: now, $lte: tomorrow },
      reminderSent: false,
    }).exec();

    if (applications.length > 0) {
      this.logger.log(`Tìm thấy ${applications.length} đơn ứng tuyển cần nhắc nhở.`);
      
      for (const app of applications) {
        // Log nhắc nhở (thay vì gửi email thật trong MVP)
        const upcomingInterview = app.interviews.find(i => i.date >= now && i.date <= tomorrow);
        
        if (upcomingInterview) {
          this.logger.warn(
            `🔔 NHẮC NHỞ: Bạn có buổi phỏng vấn vòng ${upcomingInterview.round} tại ${app.companyName} ` +
            `vào lúc ${upcomingInterview.date.toLocaleString('vi-VN')}. ` +
            `Hình thức: ${upcomingInterview.type}. Địa điểm/Link: ${upcomingInterview.locationOrLink || 'Chưa cập nhật'}`
          );

          // Đánh dấu đã gửi nhắc nhở để tránh gửi lặp lại
          app.reminderSent = true;
          await app.save();
        }
      }
    }
  }

  /**
   * Chạy mỗi ngày lúc 9:00 sáng để nhắc nhở follow-up
   */
  @Cron('0 9 * * *')
  async handleFollowUpReminders() {
    this.logger.debug('Đang kiểm tra lịch follow-up...');

    const now = new Date();
    now.setHours(0, 0, 0, 0);
    
    const applications = await this.applicationModel.find({
      followUpDate: { $lte: now },
      status: 'applied',
    }).exec();

    for (const app of applications) {
      this.logger.log(
        `📬 FOLLOW-UP: Đã đến lúc hỏi thăm kết quả ứng tuyển tại ${app.companyName} (vị trí ${app.position}).`
      );
    }
  }
}
