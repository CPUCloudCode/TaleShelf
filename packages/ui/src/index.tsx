'use client';
import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as MenuPrimitive from '@radix-ui/react-dropdown-menu';
export { Select, DatePicker, DateTimePicker, MultiSelect } from './fields';
export {
  Root as Popover,
  Trigger as PopoverTrigger,
  Portal as PopoverPortal,
  Content as PopoverContent,
} from '@radix-ui/react-popover';
/** Bare dialog parts for full-screen stages; everything else uses `Dialog`. */
export {
  Root as StageRoot,
  Portal as StagePortal,
  Overlay as StageOverlay,
  Content as StageContent,
  Title as StageTitle,
  Description as StageDescription,
  Close as StageClose,
} from '@radix-ui/react-dialog';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export function cn(...values: ClassValue[]) {
  return twMerge(clsx(values));
}
const button = cva('button', {
  variants: {
    variant: {
      primary: 'button-primary',
      secondary: 'button-secondary',
      ghost: 'button-ghost',
      danger: 'button-danger',
    },
    size: { sm: 'button-sm', md: '', lg: 'button-lg', icon: 'button-icon' },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});
export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof button> & { asChild?: boolean };
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { asChild = false, variant, size, className, type, ...props },
  ref,
) {
  const Component = asChild ? Slot : 'button';
  return (
    <Component
      ref={ref}
      className={cn(button({ variant, size }), className)}
      {...(asChild ? {} : { type: type ?? 'button' })}
      {...props}
    />
  );
});
function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
/** Whether a pull that starts at `target` may move the sheet instead of what is under the finger. */
function sheetOwnsTouch(sheet: HTMLElement, target: Element) {
  // The handle has its own gesture; on larger screens it is hidden and the dialog is no sheet.
  const handle = sheet.querySelector<HTMLElement>('.dialog-handle');
  if (!handle?.offsetHeight || handle.contains(target)) return false;
  const focused = document.activeElement;
  if (
    focused &&
    sheet.contains(focused) &&
    focused.matches('input:not([type="checkbox"], [type="radio"]), textarea, [contenteditable]')
  )
    return false;
  for (let node: Element | null = target; node; node = node.parentElement) {
    if (node.matches('input[type="range"], textarea, iframe, video')) return false;
    if (node.scrollTop > 0 || getComputedStyle(node).touchAction === 'none') return false;
    if (node === sheet) return true;
  }
  return false;
}
/**
 * Phones: a sheet scrolled to its top follows a finger that pulls it down, wherever the finger
 * starts. Once something was typed only the handle closes it, so that no input gets lost.
 */
function useSheetPull(
  sheet: HTMLElement | null,
  enabled: boolean,
  onPull: (distance: number) => void,
  onClose: () => void,
) {
  const handlers = React.useRef({ onPull, onClose });
  React.useEffect(() => {
    handlers.current = { onPull, onClose };
  });
  React.useEffect(() => {
    if (!sheet || !enabled) return;
    let start: { x: number; y: number; at: number } | null = null;
    let pulling = false;
    let distance = 0;
    let edited = false;
    const reset = () => {
      if (pulling) handlers.current.onPull(0);
      start = null;
      pulling = false;
      distance = 0;
    };
    const onStart = (event: TouchEvent) => {
      if (start) return reset();
      const touch = event.touches[0];
      if (edited || event.touches.length !== 1 || !touch) return;
      if (sheetOwnsTouch(sheet, event.target as Element))
        start = { x: touch.clientX, y: touch.clientY, at: performance.now() };
    };
    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!start || !touch) return;
      const down = touch.clientY - start.y;
      if (!pulling) {
        const across = Math.abs(touch.clientX - start.x);
        if (Math.max(Math.abs(down), across) < 4) return;
        // Scrolling, a swipe through a row, or a movement the browser already uses.
        if (down <= across || !event.cancelable) return reset();
        pulling = true;
      }
      if (event.cancelable) event.preventDefault();
      distance = Math.max(0, down);
      handlers.current.onPull(distance);
    };
    const onEnd = (event: TouchEvent) => {
      if (!start) return;
      const fast = distance > 40 && distance / (performance.now() - start.at) > 0.6;
      const close = event.type === 'touchend' && pulling && (distance > 120 || fast);
      reset();
      if (close) handlers.current.onClose();
    };
    const onInput = () => {
      edited = true;
    };
    sheet.addEventListener('touchstart', onStart, { passive: true });
    sheet.addEventListener('touchmove', onMove, { passive: false });
    sheet.addEventListener('touchend', onEnd);
    sheet.addEventListener('touchcancel', onEnd);
    sheet.addEventListener('input', onInput);
    return () => {
      sheet.removeEventListener('touchstart', onStart);
      sheet.removeEventListener('touchmove', onMove);
      sheet.removeEventListener('touchend', onEnd);
      sheet.removeEventListener('touchcancel', onEnd);
      sheet.removeEventListener('input', onInput);
    };
  }, [sheet, enabled]);
}
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  size = 'md',
  hideHeader = false,
  className,
  dismissible = true,
  closeLabel = 'Schließen',
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  /** Keeps the title for assistive technology but lets the content render its own header. */
  hideHeader?: boolean;
  className?: string;
  dismissible?: boolean;
  closeLabel?: string;
}) {
  const [drag, setDrag] = React.useState(0);
  const [sheet, setSheet] = React.useState<HTMLDivElement | null>(null);
  const gesture = React.useRef({ start: 0, at: 0, distance: 0 });
  React.useEffect(() => {
    if (!open) setDrag(0);
  }, [open]);
  const change = (next: boolean) => {
    if (next || dismissible) onOpenChange(next);
  };
  useSheetPull(sheet, dismissible, setDrag, () => change(false));
  return (
    <DialogPrimitive.Root open={open} onOpenChange={change}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay" />
        <DialogPrimitive.Content
          ref={setSheet}
          className={cn('dialog-content', 'dialog-' + size, className, drag > 0 && 'is-dragging')}
          style={{ '--sheet-drag': drag + 'px' } as React.CSSProperties}
        >
          <button
            type="button"
            className="dialog-handle"
            aria-label={closeLabel}
            disabled={!dismissible}
            onClick={() => {
              if (gesture.current.distance < 6) change(false);
            }}
            onPointerDown={(event) => {
              if (!dismissible || event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              gesture.current = { start: event.clientY, at: performance.now(), distance: 0 };
            }}
            onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const distance = Math.max(0, event.clientY - gesture.current.start);
              gesture.current.distance = distance;
              setDrag(distance);
            }}
            onPointerUp={(event) => {
              const { distance, at } = gesture.current;
              if (event.currentTarget.hasPointerCapture(event.pointerId))
                event.currentTarget.releasePointerCapture(event.pointerId);
              if (distance > 96 || (distance > 30 && distance / (performance.now() - at) > 0.6))
                change(false);
              setDrag(0);
            }}
            onPointerCancel={() => {
              setDrag(0);
              gesture.current.distance = 0;
            }}
          >
            <span />
          </button>
          {hideHeader ? (
            <>
              <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">
                {description ?? title}
              </DialogPrimitive.Description>
              <DialogPrimitive.Close
                disabled={!dismissible}
                aria-label={closeLabel}
                className="dialog-close floating"
              >
                <CloseIcon />
              </DialogPrimitive.Close>
            </>
          ) : (
            <div className="dialog-heading">
              <div>
                <DialogPrimitive.Title className="dialog-title">{title}</DialogPrimitive.Title>
                <DialogPrimitive.Description
                  className={description ? 'dialog-description' : 'sr-only'}
                >
                  {description ?? title}
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                disabled={!dismissible}
                aria-label={closeLabel}
                className="dialog-close"
              >
                <CloseIcon />
              </DialogPrimitive.Close>
            </div>
          )}
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
export const Menu = MenuPrimitive.Root;
export const MenuTrigger = MenuPrimitive.Trigger;
export function MenuContent({
  children,
  align = 'end',
  className,
  onPointerDownOutside,
  onPointerDown,
  onKeyDown,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Content>) {
  // Closed with a pointer (outside click, tapped item): focus stays where the person clicked
  // instead of returning to the button, which would keep e.g. the top bar in its focus state.
  // Closed with the keyboard, focus goes back to the button as usual.
  const pointer = React.useRef(false);
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content
        align={align}
        sideOffset={6}
        collisionPadding={12}
        className={cn('menu', className)}
        onPointerDownOutside={(event) => {
          pointer.current = true;
          onPointerDownOutside?.(event);
        }}
        onPointerDown={(event) => {
          pointer.current = true;
          onPointerDown?.(event);
        }}
        onKeyDown={(event) => {
          pointer.current = false;
          onKeyDown?.(event);
        }}
        onCloseAutoFocus={(event) => {
          if (pointer.current) event.preventDefault();
          pointer.current = false;
          onCloseAutoFocus?.(event);
        }}
        {...props}
      >
        {children}
      </MenuPrimitive.Content>
    </MenuPrimitive.Portal>
  );
}
export function MenuItem({ className, ...props }: React.ComponentProps<typeof MenuPrimitive.Item>) {
  return <MenuPrimitive.Item className={cn('menu-item', className)} {...props} />;
}
export function MenuLabel({
  className,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Label>) {
  return <MenuPrimitive.Label className={cn('menu-label', className)} {...props} />;
}
export function MenuSeparator() {
  return <MenuPrimitive.Separator className="menu-separator" />;
}
export const MenuRadioGroup = MenuPrimitive.RadioGroup;
export function MenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.RadioItem>) {
  return (
    <MenuPrimitive.RadioItem className={cn('menu-item menu-radio', className)} {...props}>
      <span className="menu-check" aria-hidden="true">
        <MenuPrimitive.ItemIndicator>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </MenuPrimitive.ItemIndicator>
      </span>
      {children}
    </MenuPrimitive.RadioItem>
  );
}
