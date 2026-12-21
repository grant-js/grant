'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface CopyToClipboardProps {
  text: string;
  className?: string;
  size?: 'sm' | 'lg' | 'default' | 'icon';
  variant?: 'ghost' | 'outline' | 'default';
  showText?: boolean;
  children?: React.ReactNode;
  showToast?: boolean;
  /** The button's accessible name and tooltip when it should say what is copied ("Copy client ID"). */
  label?: string;
}

/**
 * Writes text to the clipboard and toasts the outcome (`successMessage` replaces the default
 * "Copied to clipboard"). Resolves to whether it worked.
 */
export function useCopyText() {
  const t = useTranslations('common');

  return useCallback(
    async (text: string, options?: { successMessage?: string; showToast?: boolean }) => {
      const showToast = options?.showToast ?? true;
      try {
        await navigator.clipboard.writeText(text);
        if (showToast) toast.success(options?.successMessage ?? t('copy.success'));
        return true;
      } catch (err) {
        console.error('Failed to copy text: ', err);
        if (showToast) toast.error(t('copy.error'));
        return false;
      }
    },
    [t]
  );
}

export function CopyToClipboard({
  text,
  className,
  size = 'sm',
  variant = 'ghost',
  showText = false,
  children,
  showToast = true,
  label,
}: CopyToClipboardProps) {
  const [copied, setCopied] = useState(false);
  const t = useTranslations('common');
  const copyText = useCopyText();

  const handleCopy = async () => {
    if (await copyText(text, { showToast })) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const iconSize = {
    sm: 'h-3 w-3',
    lg: 'h-5 w-5',
    default: 'h-4 w-4',
    icon: 'h-4 w-4',
  };

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleCopy}
      className={cn('transition-all duration-200 p-1 h-auto w-auto min-w-0', className)}
      title={copied ? t('copy.copied') : (label ?? t('copy.title'))}
      aria-label={label}
    >
      {copied ? <Check className={iconSize[size]} /> : <Copy className={iconSize[size]} />}
      {showText && <span className="ml-2">{copied ? t('copy.copied') : t('copy.action')}</span>}
      {children}
    </Button>
  );
}
