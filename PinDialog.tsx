import { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface PinDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  title?: string;
  description?: string;
}

export function PinDialog({ open, onOpenChange, onSuccess, title, description }: PinDialogProps) {
  const { t, unlockParental } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setPin('');
      setError(false);
      window.setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [open]);

  const submit = () => {
    if (unlockParental(pin)) {
      onSuccess();
      onOpenChange(false);
      return;
    }
    setError(true);
    setPin('');
    inputRef.current?.focus();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
        <DialogHeader>
          <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-md border border-primary/40 text-primary">
            <Lock className="h-4 w-4" aria-hidden="true" />
          </div>
          <DialogTitle className="text-start font-heading text-lg">{title ?? t('kids.locked')}</DialogTitle>
          <DialogDescription className="text-start text-sm">
            {description ?? t('kids.lockedHint')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Input
            ref={inputRef}
            value={pin}
            onChange={(event) => {
              setError(false);
              setPin(event.target.value.replace(/\D/g, '').slice(0, 4));
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submit();
            }}
            inputMode="numeric"
            autoComplete="off"
            placeholder="••••"
            aria-label={t('kids.enterPin')}
            className="h-12 px-3 text-center font-heading text-xl tracking-[0.6em]"
          />
          {error ? <p className="text-xs text-destructive">{t('kids.wrongPin')}</p> : null}
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button className="flex-1" onClick={submit} disabled={pin.length !== 4}>
              {t('kids.unlock')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
