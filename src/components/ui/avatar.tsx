'use client';

import * as React from 'react';
import * as AvatarPrimitive from '@radix-ui/react-avatar';
import { cn } from '@/lib/utils/cn';

export function UserAvatar({
  name,
  avatarUrl,
  size = 'md',
  className,
}: {
  name: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const initials = (name || 'U')
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-14 w-14 text-base'
        : 'h-9 w-9 text-xs';

  return (
    <AvatarPrimitive.Root
      className={cn(
        'relative inline-flex shrink-0 overflow-hidden rounded-full bg-indigo-100 text-indigo-700 font-semibold ring-1 ring-slate-200/80 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-slate-700',
        sizeClass,
        className
      )}
    >
      {avatarUrl ? (
        <AvatarPrimitive.Image
          src={avatarUrl}
          alt={name}
          className="aspect-square h-full w-full object-cover"
        />
      ) : null}
      <AvatarPrimitive.Fallback className="flex h-full w-full items-center justify-center">
        {initials || 'TV'}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
