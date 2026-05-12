import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

export type ApplicationStatus = 'applied' | 'interviewing' | 'rejected' | 'offer';
export type DocumentType = 'cv' | 'cover_letter' | 'other';
export type InterviewType = 'online' | 'offline';
export type InterviewResult = 'pending' | 'passed' | 'failed';

// Sub-schema cho Interview
export class ApplicationInterview {
  _id: MongooseSchema.Types.ObjectId;

  @Prop({ required: true })
  round: number;

  @Prop({ required: true })
  date: Date;

  @Prop({ type: String, enum: ['online', 'offline'], default: 'online' })
  type: InterviewType;

  @Prop()
  locationOrLink: string;

  @Prop()
  notes: string;

  @Prop({ type: String, enum: ['pending', 'passed', 'failed'], default: 'pending' })
  result: InterviewResult;
}

// Sub-schema cho Timeline
export class ApplicationTimelineEvent {
  @Prop({ required: true })
  event: string;

  @Prop({ default: Date.now })
  date: Date;

  @Prop()
  note: string;
}

// Sub-schema cho Document
export class ApplicationDocument {
  _id: MongooseSchema.Types.ObjectId;

  @Prop({ required: true })
  name: string;           // Tên hiển thị: "CV_v2.pdf"

  @Prop({ required: true })
  objectName: string;     // Tên trên MinIO: "userId/timestamp-CV_v2.pdf"

  @Prop({ required: true })
  mimetype: string;       // "application/pdf"

  @Prop({ type: String, enum: ['cv', 'cover_letter', 'other'], default: 'cv' })
  type: DocumentType;

  @Prop({ default: Date.now })
  uploadedAt: Date;
}

@Schema({ timestamps: true })
export class Application extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId: MongooseSchema.Types.ObjectId;

  @Prop({ required: true })
  companyName: string;

  @Prop({ required: true })
  position: string;

  @Prop()
  jobLink: string;

  @Prop()
  salaryRange: string;

  @Prop({
    type: String,
    enum: ['applied', 'interviewing', 'rejected', 'offer'],
    default: 'applied',
  })
  status: ApplicationStatus;

  @Prop({ default: Date.now })
  appliedDate: Date;

  @Prop()
  followUpDate: Date;

  @Prop()
  notes: string;

  // Tài liệu đính kèm (CV, Cover Letter...)
  @Prop({
    type: [
      {
        name: String,
        objectName: String,
        mimetype: String,
        type: { type: String, enum: ['cv', 'cover_letter', 'other'], default: 'cv' },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  })
  documents: ApplicationDocument[];

  // Lịch phỏng vấn
  @Prop({
    type: [
      {
        round: Number,
        date: Date,
        type: { type: String, enum: ['online', 'offline'], default: 'online' },
        locationOrLink: String,
        notes: String,
        result: { type: String, enum: ['pending', 'passed', 'failed'], default: 'pending' },
      },
    ],
    default: [],
  })
  interviews: ApplicationInterview[];

  @Prop({ default: false })
  reminderSent: boolean;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({
    type: [
      {
        event: String,
        date: { type: Date, default: Date.now },
        note: String,
      },
    ],
    default: [],
  })
  timeline: ApplicationTimelineEvent[];
}

export const ApplicationSchema = SchemaFactory.createForClass(Application);
