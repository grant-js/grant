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
  /**
   * Which text to show. `setEmail` (default): a project user exists and the holder is known to be
   * an organization user outside this project. `create`: nothing exists yet and the page does not
   * know who holds the address, so the text states what the link needs.
   */
  variant?: 'setEmail' | 'create';
  /** An extra line under the consequences, for what the link does not carry over. */
  note?: string;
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
  variant = 'setEmail',
  note,
  onConfirm,
  onCancel,
}: UserLinkIdentityDialogProps) {
  const t = useTranslations('users.linkIdentityDialog');
  const descriptionKey = variant === 'create' ? 'createDescription' : 'description';
  const consequencesKey = variant === 'create' ? 'createConsequences' : 'consequences';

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
            {t(descriptionKey, { email: email ?? '' })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <p className="text-sm text-muted-foreground">{t(consequencesKey)}</p>
        {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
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
