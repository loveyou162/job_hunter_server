import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Delete,
  Patch,
  UseGuards,
  Query,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { memoryStorage } from 'multer';
import { ApplicationsService } from './applications.service';
import { CreateApplicationDto } from './dto/create-application.dto';
import { UpdateApplicationDto } from './dto/update-application.dto';
import { AddInterviewDto } from './dto/add-interview.dto';
import { GetUser } from '../auth/get-user.decorator';
import { type ApplicationStatus } from './schemas/application.schema';

@Controller('applications')
@UseGuards(AuthGuard('jwt'))
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Post()
  create(@GetUser() user: any, @Body() createDto: CreateApplicationDto) {
    return this.applicationsService.create(user.id, createDto);
  }

  @Get()
  findAll(
    @GetUser() user: any,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('tags') tags?: string,
  ) {
    return this.applicationsService.findAll(user.id, status, search, tags);
  }

  @Get(':id')
  findOne(@GetUser() user: any, @Param('id') id: string) {
    return this.applicationsService.findOne(user.id, id);
  }

  @Put(':id')
  update(
    @GetUser() user: any,
    @Param('id') id: string,
    @Body() updateDto: UpdateApplicationDto,
  ) {
    return this.applicationsService.update(user.id, id, updateDto);
  }

  @Delete(':id')
  remove(@GetUser() user: any, @Param('id') id: string) {
    return this.applicationsService.remove(user.id, id);
  }

  @Patch(':id/status')
  updateStatus(
    @GetUser() user: any,
    @Param('id') id: string,
    @Body('status') status: ApplicationStatus,
  ) {
    return this.applicationsService.updateStatus(user.id, id, status);
  }

  // ─── Document Endpoints ────────────────────────────────────────

  /**
   * POST /applications/:id/documents
   * Upload CV hoặc tài liệu đính kèm lên MinIO
   * Form-data: file (binary), type ('cv' | 'cover_letter' | 'other')
   */
  @Post(':id/documents')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(), // Giữ file trong RAM, sau đó đẩy lên MinIO
    }),
  )
  uploadDocument(
    @GetUser() user: any,
    @Param('id') id: string,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }), // 5MB
          new FileTypeValidator({
            fileType: /^(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/,
            // Nest >=10 ưu tiên sniff magic number; bật fallback để giảm false-negative
            // khi client gửi mimetype hợp lệ nhưng không detect được signature.
            fallbackToMimetype: true,
          }),
        ],
      }),
    )
    file: Express.Multer.File,
    @Body('type') type: 'cv' | 'cover_letter' | 'other' = 'cv',
  ) {
    return this.applicationsService.uploadDocument(user.id, id, file, type);
  }

  /**
   * GET /applications/:id/documents/:docId/url
   * Lấy presigned URL để tải file (hiệu lực 1 giờ)
   */
  @Get(':id/documents/:docId/url')
  getDocumentUrl(
    @GetUser() user: any,
    @Param('id') id: string,
    @Param('docId') docId: string,
  ) {
    return this.applicationsService.getDocumentUrl(user.id, id, docId);
  }

  /**
   * DELETE /applications/:id/documents/:docId
   * Xóa tài liệu khỏi MinIO và DB
   */
  @Delete(':id/documents/:docId')
  deleteDocument(
    @GetUser() user: any,
    @Param('id') id: string,
    @Param('docId') docId: string,
  ) {
    return this.applicationsService.deleteDocument(user.id, id, docId);
  }

  // ─── Interview Endpoints ────────────────────────────────────────

  @Post(':id/interviews')
  addInterview(
    @GetUser() user: any,
    @Param('id') id: string,
    @Body() addInterviewDto: AddInterviewDto,
  ) {
    return this.applicationsService.addInterview(user.id, id, addInterviewDto);
  }

  @Put(':id/interviews/:interviewId')
  updateInterview(
    @GetUser() user: any,
    @Param('id') id: string,
    @Param('interviewId') interviewId: string,
    @Body() updateInterviewDto: Partial<AddInterviewDto>,
  ) {
    return this.applicationsService.updateInterview(
      user.id,
      id,
      interviewId,
      updateInterviewDto,
    );
  }

  @Delete(':id/interviews/:interviewId')
  removeInterview(
    @GetUser() user: any,
    @Param('id') id: string,
    @Param('interviewId') interviewId: string,
  ) {
    return this.applicationsService.removeInterview(user.id, id, interviewId);
  }
}
