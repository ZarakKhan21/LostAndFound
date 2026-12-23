import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const base = 'inline-flex items-center justify-center gap-2 rounded-[12px] h-12 px-5 t-title whitespace-nowrap transition-colors select-none disabled:pointer-events-none';
const variants: Record<Variant, string> = {
  primary: 'bg-pine text-white hover:bg-pine-hover disabled:bg-muted disabled:text-ink-4',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-subtle disabled:bg-muted disabled:text-ink-4 disabled:border-transparent',
  ghost: 'text-pine hover:bg-pine-tint disabled:text-ink-4',
  danger: 'bg-danger text-white hover:opacity-90 disabled:bg-muted disabled:text-ink-4',
};
export const buttonClass = (variant: Variant = 'primary', extra = '') => `${base} ${variants[variant]} ${extra}`;

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: ReactNode; loading?: boolean; loadingText?: string; full?: boolean };
export const Button = forwardRef<HTMLButtonElement, Props>(function Button({ variant = 'primary', icon, loading, loadingText, full, className = '', children, disabled, type = 'button', ...rest }, ref) {
  return (
    <button ref={ref} type={type} className={buttonClass(variant, `${full ? 'w-full' : ''} ${className}`)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : icon}
      <span>{loading && loadingText ? loadingText : children}</span>
    </button>
  );
});

export function ButtonLink({ variant = 'primary', icon, full, className = '', children, ...rest }: LinkProps & { variant?: Variant; icon?: ReactNode; full?: boolean }) {
  return <Link className={buttonClass(variant, `${full ? 'w-full' : ''} ${className}`)} {...rest}>{icon}<span>{children}</span></Link>;
}
