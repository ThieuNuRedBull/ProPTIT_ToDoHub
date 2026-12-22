'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Download, Smartphone, Share } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const emptySubscribe = () => () => {};
const getFalseServerSnapshot = () => false;

function getStandaloneSnapshot(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

function getIosSnapshot(): boolean {
  return /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
}

export function PwaInstallButton() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const isIos = useSyncExternalStore(
    emptySubscribe,
    getIosSnapshot,
    getFalseServerSnapshot
  );
  const isStandalone = useSyncExternalStore(
    emptySubscribe,
    getStandaloneSnapshot,
    getFalseServerSnapshot
  );
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  if (isStandalone) {
    return null;
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setIosGuideOpen(true);
  };

  if (!deferredPrompt && !isIos) {
    return null;
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleInstallClick}
        className="hidden sm:inline-flex"
      >
        <Download className="h-3.5 w-3.5" />
        <span>Cài đặt ứng dụng</span>
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Cài đặt ứng dụng lên màn hình chính"
        onClick={handleInstallClick}
        className="sm:hidden"
      >
        <Smartphone className="h-4 w-4" />
      </Button>

      <Dialog open={iosGuideOpen} onOpenChange={setIosGuideOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-indigo-600" />
              Cài đặt ứng dụng trên iPhone / iPad
            </DialogTitle>
            <DialogDescription>
              Thực hiện 5 bước sau để cài đặt Community Task Hub như ứng dụng gốc và nhận thông báo đẩy trên iOS (iOS 16.4+):
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <li className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                1
              </span>
              <span>Mở website bằng trình duyệt <strong>Safari</strong>.</span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                2
              </span>
              <span className="flex items-center gap-1.5 flex-wrap">
                Chọn biểu tượng <strong>Chia sẻ (Share)</strong>
                <Share className="inline h-4 w-4 text-indigo-600" /> ở thanh công cụ Safari.
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                3
              </span>
              <span>Chọn <strong>&quot;Thêm vào Màn hình chính&quot; (Add to Home Screen)</strong>.</span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                4
              </span>
              <span>Mở ứng dụng trực tiếp từ biểu tượng trên màn hình chính.</span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                5
              </span>
              <span>Vào mục <strong>Cài đặt</strong> và nhấn <strong>&quot;Bật thông báo&quot;</strong>.</span>
            </li>
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}
