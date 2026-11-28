import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'ghost' | 'outline' | 'destructive';
  size?: 'default' | 'sm' | 'icon';
  asChild?: boolean;
}

const variantStyles = {
  default: 'bg-[#C7D2FE] text-[#111425] hover:bg-[#E0E7FF]',
  ghost: 'text-[#B4BED0] hover:bg-[#1D2433] hover:text-[#F4F6FA]',
  outline:
    'border border-white/15 bg-[#171C28] text-[#F4F6FA] hover:bg-[#1D2433] hover:border-white/25',
  destructive: 'bg-rose-600 text-white hover:bg-rose-500',
};

const sizeStyles = {
  default: 'min-h-[44px] px-4 py-2',
  sm: 'min-h-[40px] px-3 text-sm',
  icon: 'h-11 w-11',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className = '', variant = 'default', size = 'default', asChild = false, ...props },
    ref
  ) => {
    const Comp = asChild ? 'span' : 'button';
    return (
      <Comp
        className={`inline-flex items-center justify-center rounded-[10px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A5B4FC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090B10] disabled:opacity-50 disabled:cursor-not-allowed ${
          variantStyles[variant]
        } ${sizeStyles[size]} ${className}`}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
