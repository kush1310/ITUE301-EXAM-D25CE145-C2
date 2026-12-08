import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

/**
 * CustomSelect
 *
 * Accessible custom-styled dropdown component replacing unstyled browser-native
 * <select> popups across SwiftParcel. Renders a #faf9f5 / #141413 zine-styled
 * trigger and floating z-[200] listbox menu with #d97757 active highlights,
 * keyboard navigation (Escape, ArrowUp, ArrowDown, Enter), and click-outside
 * dismissal.
 *
 * @param   {Object}   props               - Component props.
 * @param   {string}   [props.id]          - Optional DOM id matching <label htmlFor>.
 * @param   {string}   [props.ariaLabel]   - Accessible label when no visible <label> is linked.
 * @param   {string}   props.value         - Currently selected option value.
 * @param   {Function} props.onChange      - Callback invoked with the selected option value string.
 * @param   {Array<{ value: string, label: string }>} props.options - Selectable option items.
 * @param   {React.ComponentType} [props.icon] - Optional leading Lucide icon component.
 * @param   {string}   [props.placeholder] - Fallback label when value is empty.
 * @param   {string}   [props.className]   - Optional wrapper width/layout classes.
 * @returns {JSX.Element}
 */
export default function CustomSelect({
  id,
  ariaLabel,
  value,
  onChange,
  options,
  icon: LeadingIcon,
  placeholder = 'Select an option',
  className = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  const selectedOption = options.find((item) => item.value === value);

  useEffect(() => {
    function handlePointerDownOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handlePointerDownOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handlePointerDownOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  /**
   * handleOptionSelect
   *
   * Propagates chosen option value to parent state and closes the listbox.
   *
   * @param   {string} nextValue - Option value selected by click or keyboard.
   * @returns {void}
   */
  function handleOptionSelect(nextValue) {
    onChange(nextValue);
    setIsOpen(false);
  }

  /**
   * handleTriggerKeyDown
   *
   * Supports ArrowDown / ArrowUp stepping through options directly from the
   * trigger button for keyboard accessibility.
   *
   * @param   {React.KeyboardEvent<HTMLButtonElement>} event - Keyboard event.
   * @returns {void}
   */
  function handleTriggerKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      const currentIndex = options.findIndex((item) => item.value === value);
      if (options.length === 0) {
        return;
      }
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = (currentIndex + delta + options.length) % options.length;
      onChange(options[nextIndex].value);
    }
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg border-[1.5px] border-ink bg-paper-light px-3.5 py-2 text-left text-sm font-semibold text-ink transition-all duration-200 hover:bg-paper-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
      >
        <span className="flex min-w-0 items-center gap-2">
          {LeadingIcon && (
            <LeadingIcon className="h-4 w-4 shrink-0 text-orange-deep" aria-hidden="true" />
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-ink transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <ul
          role="listbox"
          aria-label={ariaLabel || 'Options'}
          className="zine-card-elevated absolute left-0 right-0 z-[200] mt-1.5 max-h-64 min-w-[200px] overflow-y-auto bg-paper-light p-1.5"
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <li
                key={option.value}
                role="option"
                aria-selected={isSelected}
                onClick={() => handleOptionSelect(option.value)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2 text-sm transition-colors duration-150 ${
                  isSelected
                    ? 'bg-burnt-orange font-bold text-ink'
                    : 'font-medium text-ink hover:bg-paper-dark'
                }`}
              >
                <span className="truncate">{option.label}</span>
                {isSelected && (
                  <Check className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
