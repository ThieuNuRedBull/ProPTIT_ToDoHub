'use client';

import { useEffect, useRef, useState } from 'react';
import { Bold, Italic, List, ListOrdered, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { isValidHttpsUrl, sanitizeRichTextHtml } from '@/lib/utils/sanitize';

/**
 * Trình soạn thảo Rich Text an toàn hỗ trợ đúng 5 định dạng theo SPEC mục 6:
 * Bold, Italic, Bullet List, Numbered List, Hyperlink (chỉ HTTPS).
 * Tự động làm sạch HTML chống XSS khi nhập/dán và trước khi lưu.
 */
export function SafeRichTextEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (cleanHtml: string) => void;
}) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (el.innerHTML !== value && document.activeElement !== el) {
      el.innerHTML = sanitizeRichTextHtml(value);
    }
  }, [value]);

  const emitCleaned = () => {
    const el = editorRef.current;
    if (!el) return;
    const cleaned = sanitizeRichTextHtml(el.innerHTML);
    onChange(cleaned);
  };

  const execFormat = (command: string, arg?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    emitCleaned();
  };

  const openHyperlinkDialog = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
    setLinkUrl('https://');
    setLinkError(null);
    setLinkDialogOpen(true);
  };

  const applyHyperlink = () => {
    if (!isValidHttpsUrl(linkUrl)) {
      setLinkError('Liên kết bắt buộc phải bắt đầu bằng https:// hợp lệ.');
      return;
    }

    const el = editorRef.current;
    if (el) {
      el.focus();
      const sel = window.getSelection();
      if (sel && savedRangeRef.current) {
        sel.removeAllRanges();
        sel.addRange(savedRangeRef.current);
      }
      if (sel && sel.isCollapsed) {
        document.execCommand(
          'insertHTML',
          false,
          `<a href="${linkUrl.trim()}" target="_blank" rel="noopener noreferrer">${linkUrl.trim()}</a>`
        );
      } else {
        document.execCommand('createLink', false, linkUrl.trim());
      }
      emitCleaned();
    }

    setLinkDialogOpen(false);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-800/60">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="In đậm (Bold)"
          onClick={() => execFormat('bold')}
        >
          <Bold className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="In nghiêng (Italic)"
          onClick={() => execFormat('italic')}
        >
          <Italic className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Danh sách chấm tròn (Bullet List)"
          onClick={() => execFormat('insertUnorderedList')}
        >
          <List className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Danh sách đánh số (Numbered List)"
          onClick={() => execFormat('insertOrderedList')}
        >
          <ListOrdered className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Chèn liên kết HTTPS (Hyperlink)"
          onClick={openHyperlinkDialog}
        >
          <Link2 className="h-4 w-4" />
          <span className="text-xs">Chèn link</span>
        </Button>
      </div>

      {/* Editable Surface */}
      <div
        ref={editorRef}
        role="textbox"
        aria-multiline="true"
        aria-label="Mô tả chi tiết nhiệm vụ"
        contentEditable
        suppressContentEditableWarning
        onInput={() => {
          const el = editorRef.current;
          if (el) onChange(el.innerHTML);
        }}
        onBlur={emitCleaned}
        onPaste={(e) => {
          e.preventDefault();
          const html = e.clipboardData.getData('text/html');
          const text = e.clipboardData.getData('text/plain');
          const clean = html
            ? sanitizeRichTextHtml(html)
            : sanitizeRichTextHtml(`<p>${text.replace(/\n/g, '<br/>')}</p>`);
          document.execCommand('insertHTML', false, clean);
          emitCleaned();
        }}
        className="rich-text-content min-h-[160px] px-3.5 py-3 text-sm text-slate-900 focus:outline-none dark:text-slate-100"
      />

      <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Chèn liên kết an toàn (HTTPS)</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="rt-link-url">Địa chỉ URL</Label>
            <Input
              id="rt-link-url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://docs.google.com/..."
            />
            {linkError ? (
              <p className="text-xs text-rose-600">{linkError}</p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setLinkDialogOpen(false)}
            >
              Hủy
            </Button>
            <Button type="button" onClick={applyHyperlink}>
              Chèn liên kết
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
