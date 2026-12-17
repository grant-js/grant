'use client';

import { useTranslations } from 'next-intl';
import { Link2 } from 'lucide-react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface UserLinkIdentityDialogProps {
  /** The address held by the existing user; the step is open while it is set. */
  email: string | null;
  isLinking: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * The "Link to the existing user?" confirm step, shared by the set-email dialog and the
 * create-user page. It only asks; the caller runs `linkProjectUserIdentity`.
 */
export function UserLinkIdentityDialog({
  email,
  isLinking,
  onConfirm,
  onCancel,
}: UserLinkIdentityDialogProps) {
  const t = useTranslations('users.linkIdentityDialog');

  return (
    <AlertDialog
      open={email !== null}
      onOpenChange={(open) => {
        if (!open && !isLinking) onCancel();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5" />
            {t('title')}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t('description', { email: email ?? '' })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <p className="text-sm text-muted-foreground">{t('consequences')}</p>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLinking}>{t('cancel')}</AlertDialogCancel>
          <AlertDialogAction
            disabled={isLinking}
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
          >
            {isLinking ? t('linking') : t('confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
