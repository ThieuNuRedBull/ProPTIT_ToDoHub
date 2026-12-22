import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  const rawSize = Number(request.nextUrl.searchParams.get('size') ?? '192');
  const size = rawSize === 512 ? 512 : 192;
  const radius = Math.round(size * 0.22);
  const innerSize = Math.round(size * 0.62);
  const iconSvgSize = Math.round(size * 0.34);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #4F46E5 0%, #2563EB 100%)',
          borderRadius: `${radius}px`,
        }}
      >
        <div
          style={{
            width: `${innerSize}px`,
            height: `${innerSize}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: `${Math.round(innerSize * 0.24)}px`,
            backgroundColor: 'rgba(255, 255, 255, 0.16)',
          }}
        >
          <svg
            width={iconSvgSize}
            height={iconSvgSize}
            viewBox="0 0 24 24"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>
      </div>
    ),
    {
      width: size,
      height: size,
    }
  );
}
