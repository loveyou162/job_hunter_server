import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Minio from 'minio';

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private minioClient: Minio.Client;
  private bucketName: string;

  constructor(private configService: ConfigService) {
    this.minioClient = new Minio.Client({
      endPoint: this.configService.get<string>('MINIO_ENDPOINT', 'localhost'),
      port: parseInt(this.configService.get<string>('MINIO_PORT', '9000')),
      useSSL: this.configService.get<string>('MINIO_USE_SSL') === 'true',
      accessKey: this.configService.get<string>('MINIO_ACCESS_KEY', 'admin'),
      secretKey: this.configService.get<string>('MINIO_SECRET_KEY', '12345678'),
    });

    this.bucketName = this.configService.get<string>(
      'MINIO_BUCKET_NAME',
      'job-hunting-tracker',
    );
  }

  // Tự động tạo bucket khi khởi động nếu chưa có
  async onModuleInit() {
    try {
      const exists = await this.minioClient.bucketExists(this.bucketName);
      if (!exists) {
        await this.minioClient.makeBucket(this.bucketName, 'us-east-1');
        this.logger.log(`✅ Bucket "${this.bucketName}" đã được tạo thành công`);
      } else {
        this.logger.log(`✅ Bucket "${this.bucketName}" đã tồn tại, sẵn sàng sử dụng`);
      }
    } catch (error) {
      this.logger.error('❌ Lỗi kết nối MinIO:', error.message);
    }
  }

  /**
   * Upload file lên MinIO
   * @param objectName Tên file trên MinIO (ví dụ: userId/uuid.pdf)
   * @param buffer Buffer của file
   * @param mimetype Loại file (application/pdf...)
   * @returns URL public để truy cập file
   */
  async uploadFile(
    objectName: string,
    buffer: Buffer,
    mimetype: string,
  ): Promise<string> {
    await this.minioClient.putObject(
      this.bucketName,
      objectName,
      buffer,
      buffer.length,
      { 'Content-Type': mimetype },
    );

    return objectName;
  }

  /**
   * Tạo URL có thời hạn để tải file (Presigned URL)
   * @param objectName Tên file trên MinIO
   * @param expirySeconds Thời gian hết hạn (mặc định 1 giờ)
   */
  async getPresignedUrl(
    objectName: string,
    expirySeconds = 3600,
  ): Promise<string> {
    return this.minioClient.presignedGetObject(
      this.bucketName,
      objectName,
      expirySeconds,
    );
  }

  /**
   * Xóa file khỏi MinIO
   */
  async deleteFile(objectName: string): Promise<void> {
    await this.minioClient.removeObject(this.bucketName, objectName);
  }

  /**
   * Tạo tên file duy nhất theo format: userId/timestamp-originalName
   */
  generateObjectName(userId: string, originalName: string): string {
    const timestamp = Date.now();
    const safeFileName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
    return `${userId}/${timestamp}-${safeFileName}`;
  }
}
