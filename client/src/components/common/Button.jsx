import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Button({
  children,
  variant = 'gold',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  icon: Icon,
  ...rest
}) {
  const variants = {
    gold: 'btn-gold',
    dark: 'btn-dark',
    outline: 'btn-outline',
    danger: 'btn-danger',
    ghost: 'inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition',
  };

  const sizes = {
    sm: '!px-3 !py-1.5 !text-xs',
    md: '',
    lg: '!px-5 !py-3 !text-base',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${variants[variant] || variants.gold} ${sizes[size] || ''} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : Icon ? <Icon className="w-4 h-4" /> : null}
      {children}
    </button>
  );
}
