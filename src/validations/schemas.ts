import { z } from 'zod';
import { isValidHttpsUrl } from '@/lib/utils/sanitize';

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username phải có ít nhất 3 ký tự.')
  .max(30, 'Username không vượt quá 30 ký tự.')
  .regex(/^[a-z0-9_]+$/, 'Username chỉ được chứa chữ thường, chữ số và dấu gạch dưới (_).')
  .refine((val) => val !== 'all', 'Không được đặt username trùng với từ khóa hệ thống "all".');

export const loginSchema = z.object({
  email: z.string().trim().email('Địa chỉ email không hợp lệ.'),
  password: z.string().min(6, 'Mật khẩu phải có ít nhất 6 ký tự.'),
});

export const registerSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, 'Họ và tên phải có ít nhất 2 ký tự.')
      .max(100, 'Họ và tên không quá 100 ký tự.'),
    username: usernameSchema,
    email: z.string().trim().email('Địa chỉ email không hợp lệ.'),
    password: z
      .string()
      .min(8, 'Mật khẩu phải có ít nhất 8 ký tự.')
      .max(72, 'Mật khẩu không vượt quá 72 ký tự.'),
    confirmPassword: z.string(),
    mode: z.enum(['invite', 'bootstrap']),
    inviteCode: z.string().trim().optional(),
    bootstrapSecret: z.string().trim().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp.',
    path: ['confirmPassword'],
  })
  .refine(
    (data) => {
      if (data.mode === 'invite') {
        return Boolean(data.inviteCode && data.inviteCode.length >= 6);
      }
      return Boolean(data.bootstrapSecret && data.bootstrapSecret.length >= 8);
    },
    {
      message: 'Vui lòng nhập mã mời hoặc khóa khởi tạo hợp lệ.',
      path: ['inviteCode'],
    }
  );

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Vui lòng nhập địa chỉ email hợp lệ.'),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự.')
      .max(72, 'Mật khẩu không vượt quá 72 ký tự.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp.',
    path: ['confirmPassword'],
  });

export const profileUpdateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Tên hiển thị phải có ít nhất 2 ký tự.')
    .max(100, 'Tên hiển thị tối đa 100 ký tự.'),
  username: usernameSchema,
  avatarUrl: z.string().trim().nullable().optional(),
});

export const taskLinkInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tiêu đề liên kết.')
    .max(150, 'Tiêu đề liên kết tối đa 150 ký tự.'),
  url: z
    .string()
    .trim()
    .refine(isValidHttpsUrl, 'Liên kết bắt buộc phải sử dụng giao thức an toàn https://'),
});

export const taskAttachmentInputSchema = z.object({
  storagePath: z.string().min(3),
  fileName: z.string().min(1).max(200),
  mimeType: z.enum(['image/webp', 'image/jpeg', 'image/png']),
  sizeBytes: z.number().int().positive().max(512000, 'Mỗi ảnh tối đa 500KB.'),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
});

export const taskFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Tiêu đề nhiệm vụ phải từ 3 ký tự trở lên.')
      .max(250, 'Tiêu đề nhiệm vụ tối đa 250 ký tự.'),
    descriptionHtml: z.string().max(30000, 'Nội dung mô tả quá dài.'),
    deadlineDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Vui lòng chọn ngày deadline.'),
    deadlineTime: z.string().regex(/^\d{2}:\d{2}$/, 'Vui lòng chọn giờ deadline.'),
    priority: z.enum(['low', 'medium', 'high', 'urgent']),
    status: z.enum(['draft', 'published']),
    isPinned: z.boolean(),
    assignAll: z.boolean(),
    selectedGroupIds: z.array(z.string().uuid()),
    selectedUserIds: z.array(z.string().uuid()),
    links: z.array(taskLinkInputSchema).max(10, 'Tối đa 10 liên kết cho mỗi nhiệm vụ.'),
    attachments: z.array(taskAttachmentInputSchema).max(6, 'Tối đa 6 hình ảnh cho mỗi nhiệm vụ.'),
    pruneUnselected: z.boolean().optional(),
  })
  .refine(
    (data) => {
      if (data.status === 'draft') return true;
      return (
        data.assignAll ||
        data.selectedGroupIds.length > 0 ||
        data.selectedUserIds.length > 0
      );
    },
    {
      message: 'Khi xuất bản nhiệm vụ, vui lòng chọn @all, ít nhất 1 nhóm hoặc 1 thành viên.',
      path: ['assignAll'],
    }
  );

export const groupFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Tên nhóm phải từ 2 ký tự trở lên.')
    .max(100, 'Tên nhóm tối đa 100 ký tự.'),
  groupTag: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => (v.startsWith('@') ? v : `@${v}`))
    .refine(
      (v) => /^@[a-z0-9_]{2,40}$/.test(v) && v !== '@all',
      'Group Tag phải có dạng @ten_nhom (chữ thường, số, gạch dưới) và không trùng @all.'
    ),
  description: z.string().trim().max(300, 'Mô tả nhóm tối đa 300 ký tự.').optional(),
});

export const inviteCodeFormSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{6,32}$/, 'Mã mời từ 6–32 ký tự chữ hoa, số, gạch ngang hoặc gạch dưới.'),
  description: z.string().trim().max(200).optional(),
  maxUses: z.number().int().min(1).max(1000).nullable(),
  expiresInDays: z.number().int().min(1).max(365).nullable(),
  autoApprove: z.boolean(),
});

export const pushSubscriptionInputSchema = z.object({
  endpoint: z.string().url().startsWith('https://'),
  keys: z.object({
    p256dh: z.string().min(10),
    auth: z.string().min(8),
  }),
  deviceLabel: z.string().trim().max(100).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type TaskFormInput = z.infer<typeof taskFormSchema>;
export type GroupFormInput = z.infer<typeof groupFormSchema>;
export type InviteCodeFormInput = z.infer<typeof inviteCodeFormSchema>;
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionInputSchema>;
