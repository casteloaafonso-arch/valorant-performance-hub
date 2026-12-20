import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4655]/60 disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none',
  {
    variants: {
      variant: {
        default: 'bg-[#FF4655] text-white hover:bg-[#E63946] shadow-[0_6px_20px_-6px_rgba(255,70,85,0.6)] active:scale-[0.98]',
        secondary: 'bg-zinc-800/90 text-zinc-100 hover:bg-zinc-700/90 border border-white/10',
        outline: 'border border-white/12 bg-transparent text-zinc-200 hover:bg-white/5 hover:border-white/25',
        ghost: 'text-zinc-300 hover:bg-white/6 hover:text-white',
        destructive: 'bg-rose-950/80 text-rose-300 border border-rose-500/30 hover:bg-rose-900/80',
        emerald: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 px-3 text-xs rounded-md',
        lg: 'h-11 px-6 text-sm',
        icon: 'h-9 w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
);
Button.displayName = 'Button';
