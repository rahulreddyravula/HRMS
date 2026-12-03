import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary: 'ph-btn-primary',
  secondary: 'ph-btn-secondary',
  danger: 'ph-btn-danger',
  success: 'ph-btn-success',
  ghost: 'ph-btn-ghost',
};

const SIZE_CLASSES = {
  sm: 'ph-btn-sm',
  md: 'ph-btn-md',
  lg: 'ph-btn-lg',
};

export const Button = forwardRef(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled = false,
      type = 'button',
      className = '',
      leftIcon = null,
      rightIcon = null,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || isLoading;
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={`ph-btn ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary} ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          leftIcon
        )}
        {children}
        {!isLoading && rightIcon}
      </button>
    );
  }
);

Button.displayName = 'Button';
export default Button;
