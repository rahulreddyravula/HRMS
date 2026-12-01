import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export const Select = forwardRef(
  (
    {
      label,
      error,
      helperText,
      id,
      name,
      value,
      defaultValue,
      onChange,
      onBlur,
      disabled = false,
      options = [],
      placeholder = 'Select an option',
      className = '',
      containerClassName = '',
      required = false,
      size = 'md',
      'aria-label': ariaLabel,
      ...rest
    },
    forwardedRef
  ) => {
    const generatedId = useId();
    const selectId = id || generatedId;
    const listboxId = `${selectId}-listbox`;

    const isControlled = value !== undefined;
    const [internalValue, setInternalValue] = useState(defaultValue ?? '');
    const [isOpen, setIsOpen] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const [menuStyle, setMenuStyle] = useState(null);

    const triggerRef = useRef(null);
    const menuRef = useRef(null);

    const setMergedRef = useCallback(
      (node) => {
        triggerRef.current = node;
        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef]
    );

    const allItems = useMemo(() => {
      const items = [];
      if (placeholder) {
        items.push({ value: '', label: placeholder, isPlaceholder: true });
      }
      for (const opt of options) {
        items.push({ value: String(opt.value), label: opt.label, isPlaceholder: false });
      }
      return items;
    }, [options, placeholder]);

    const currentValue = String(isControlled ? value ?? '' : internalValue ?? '');
    const selectedItem =
      allItems.find((item) => item.value === currentValue) || allItems[0] || null;

    const updatePosition = useCallback(() => {
      const trigger = triggerRef.current;
      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();
      const viewportPadding = 8;
      const gap = 6;
      const maxDesiredHeight = 240;

      const spaceBelow = window.innerHeight - rect.bottom - viewportPadding - gap;
      const spaceAbove = rect.top - viewportPadding - gap;
      const openUpward = spaceBelow < 160 && spaceAbove > spaceBelow;

      const availableSpace = Math.max(120, openUpward ? spaceAbove : spaceBelow);
      const maxHeight = Math.min(maxDesiredHeight, availableSpace);

      const width = Math.min(rect.width, window.innerWidth - viewportPadding * 2);
      const maxLeft = Math.max(viewportPadding, window.innerWidth - width - viewportPadding);
      const left = Math.min(Math.max(viewportPadding, rect.left), maxLeft);

      setMenuStyle({
        position: 'fixed',
        left: `${left}px`,
        width: `${width}px`,
        maxHeight: `${maxHeight}px`,
        zIndex: 120,
        ...(openUpward
          ? { bottom: `${window.innerHeight - rect.top + gap}px` }
          : { top: `${rect.bottom + gap}px` }),
      });
    }, []);

    useLayoutEffect(() => {
      if (!isOpen) return;
      updatePosition();
    }, [isOpen, updatePosition, allItems.length]);

    useEffect(() => {
      if (!isOpen) return undefined;

      const selectedIdx = allItems.findIndex((item) => item.value === currentValue);
      setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : 0);

      const handlePointerDown = (e) => {
        if (
          triggerRef.current?.contains(e.target) ||
          menuRef.current?.contains(e.target)
        ) {
          return;
        }
        setIsOpen(false);
        onBlur?.({ target: { name, value: currentValue } });
      };

      const handleViewportChange = (e) => {
        if (e.type === 'scroll' && menuRef.current?.contains(e.target)) {
          return;
        }
        updatePosition();
      };

      const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          setIsOpen(false);
          triggerRef.current?.focus();
        }
      };

      document.addEventListener('mousedown', handlePointerDown);
      document.addEventListener('touchstart', handlePointerDown);
      window.addEventListener('resize', handleViewportChange);
      window.addEventListener('scroll', handleViewportChange, true);
      window.addEventListener('keydown', handleKeyDown);

      return () => {
        document.removeEventListener('mousedown', handlePointerDown);
        document.removeEventListener('touchstart', handlePointerDown);
        window.removeEventListener('resize', handleViewportChange);
        window.removeEventListener('scroll', handleViewportChange, true);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }, [isOpen, allItems, currentValue, name, onBlur, updatePosition]);

    const commitSelection = (nextValue) => {
      if (!isControlled) {
        setInternalValue(nextValue);
      }
      onChange?.({
        target: { name, value: nextValue },
        currentTarget: { name, value: nextValue },
        type: 'change',
      });
      setIsOpen(false);
      triggerRef.current?.focus();
    };

    const handleTriggerKeyDown = (e) => {
      if (disabled) return;

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!isOpen) {
          setIsOpen(true);
          return;
        }
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        setHighlightedIndex((prev) => {
          if (allItems.length === 0) return -1;
          const next = (prev + delta + allItems.length) % allItems.length;
          return next;
        });
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!isOpen) {
          setIsOpen(true);
        } else if (highlightedIndex >= 0 && allItems[highlightedIndex]) {
          commitSelection(allItems[highlightedIndex].value);
        }
      } else if (e.key === 'Home' && isOpen && allItems.length > 0) {
        e.preventDefault();
        setHighlightedIndex(0);
      } else if (e.key === 'End' && isOpen && allItems.length > 0) {
        e.preventDefault();
        setHighlightedIndex(allItems.length - 1);
      } else if (e.key === 'Tab' && isOpen) {
        setIsOpen(false);
      }
    };

    const isSmall = size === 'sm';
    const displayLabel = selectedItem ? selectedItem.label : placeholder;
    const isShowingPlaceholder = !selectedItem || (selectedItem.isPlaceholder && currentValue === '');

    return (
      <div className={`w-full ${containerClassName}`}>
        {label && (
          <label htmlFor={selectId} className="ph-label">
            {label}
            {required && <span className="ml-0.5 text-danger">*</span>}
          </label>
        )}

        <div className="relative">
          <button
            ref={setMergedRef}
            id={selectId}
            type="button"
            name={name}
            disabled={disabled}
            role="combobox"
            aria-label={ariaLabel}
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            aria-controls={isOpen ? listboxId : undefined}
            aria-invalid={Boolean(error)}
            onClick={() => !disabled && setIsOpen((prev) => !prev)}
            onKeyDown={handleTriggerKeyDown}
            className={`ph-control ph-select-trigger ${
              isSmall ? 'ph-select-trigger-sm' : ''
            } ${error ? 'ph-control-error' : 'ph-control-default'} ${className}`}
            {...rest}
          >
            <span
              className={`min-w-0 flex-1 truncate ${
                isShowingPlaceholder && currentValue === '' && !placeholder
                  ? 'text-slate-400'
                  : 'text-ink'
              }`}
            >
              {displayLabel}
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-muted transition-transform duration-150 ${
                isOpen ? 'rotate-180 text-primary' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {isOpen &&
          menuStyle &&
          createPortal(
            <ul
              ref={menuRef}
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel || label || 'Options'}
              style={menuStyle}
              className="ph-select-menu"
            >
              {allItems.length === 0 ? (
                <li className="px-3 py-2 text-xs text-muted">No options available</li>
              ) : (
                allItems.map((item, idx) => {
                  const isSelected = item.value === currentValue;
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <li key={`${item.value}-${idx}`} role="presentation">
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        onClick={() => commitSelection(item.value)}
                        className={`ph-select-option ${
                          isSmall ? 'ph-select-option-sm' : ''
                        } ${
                          isSelected
                            ? 'ph-select-option-selected'
                            : isHighlighted
                            ? 'ph-select-option-active'
                            : 'ph-select-option-default'
                        }`}
                      >
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>,
            document.body
          )}

        {error ? (
          <p className="mt-1 text-xs font-medium text-danger" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p className="mt-1 text-xs text-muted">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Select.displayName = 'Select';
export default Select;
