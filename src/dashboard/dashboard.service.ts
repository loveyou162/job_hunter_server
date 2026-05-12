import { Injectable } from '@nestjs/common';
import { ApplicationsService } from '../applications/applications.service';

@Injectable()
export class DashboardService {
  constructor(private readonly applicationsService: ApplicationsService) {}

  async getDashboardData(userId: string) {
    const advancedStats = await this.applicationsService.getAdvancedStats(userId);
    const { byStatus, totalWithInterviews, weeklyStats } = advancedStats;

    const total = Object.values(byStatus).reduce((a: number, b: number) => a + b, 0) as number;
    const offerCount = (byStatus['offer'] || 0) as number;

    // Tính toán tỷ lệ chuyển đổi (Conversion Rates)
    const interviewRate = total > 0 ? ((totalWithInterviews as number) / total) * 100 : 0;
    const offerRate = total > 0 ? (offerCount / total) * 100 : 0;

    // Gợi ý thông minh (Smart Suggestions - Feature 6)
    const suggestions = this.getSuggestions(total, interviewRate, offerRate, offerCount);

    return {
      total,
      byStatus,
      conversionRates: {
        interviewRate: Math.round(interviewRate * 10) / 10, // Làm tròn 1 chữ số thập phân
        offerRate: Math.round(offerRate * 10) / 10,
      },
      weeklyStats,
      suggestions,
    };
  }

  private getSuggestions(total: number, interviewRate: number, offerRate: number, offerCount: number) {
    const suggestions: { type: string; message: string; action: string }[] = [];

    if (total === 0) {
      suggestions.push({
        type: 'info',
        message: 'Bắt đầu hành trình tìm việc bằng cách thêm đơn ứng tuyển đầu tiên của bạn!',
        action: 'Thêm đơn ứng tuyển'
      });
      return suggestions;
    }

    if (total > 5 && interviewRate < 10) {
      suggestions.push({
        type: 'warning',
        message: 'Tỷ lệ phỏng vấn của bạn khá thấp (<10%). Hãy cân nhắc việc tối ưu hóa lại CV hoặc Cover Letter.',
        action: 'Cải thiện CV'
      });
    }

    if (interviewRate > 20 && offerRate < 5 && offerCount === 0) {
      suggestions.push({
        type: 'warning',
        message: 'Bạn có nhiều buổi phỏng vấn nhưng chưa nhận được offer. Có lẽ bạn nên luyện tập thêm kỹ năng phỏng vấn.',
        action: 'Luyện phỏng vấn'
      });
    }

    if (offerCount > 0) {
      suggestions.push({
        type: 'success',
        message: 'Chúc mừng bạn đã có offer! Đừng quên cập nhật trạng thái và chuẩn bị cho hành trình mới.',
        action: 'Xem Offer'
      });
    } else if (total > 0 && total < 10) {
      suggestions.push({
        type: 'info',
        message: 'Hãy tiếp tục nộp thêm đơn ứng tuyển để tăng cơ hội nhận được lời mời phỏng vấn.',
        action: 'Tìm việc mới'
      });
    }

    return suggestions;
  }
}
