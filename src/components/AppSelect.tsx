import React, { Children, isValidElement, useId, type ChangeEventHandler, type ReactNode, type SelectHTMLAttributes } from 'react';
import { StyledSelect, type StyledSelectOption } from './StyledSelect';

type OptionElementProps = { value?: string | number; disabled?: boolean; children?: ReactNode };

function collectOptionText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectOptionText).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return collectOptionText(node.props.children);
  return '';
}

function collectOptions(children: ReactNode, output: StyledSelectOption[] = []): StyledSelectOption[] {
  Children.forEach(children, (child) => {
    if (!isValidElement<OptionElementProps>(child)) return;
    if (child.type === React.Fragment) {
      collectOptions(child.props.children, output);
      return;
    }
    if (typeof child.type === 'string' && child.type.toLowerCase() === 'option') {
      const optionValue = child.props.value === undefined ? collectOptionText(child.props.children) : String(child.props.value);
      output.push({ value: optionValue, label: collectOptionText(child.props.children), disabled: child.props.disabled });
    }
  });
  return output;
}

export type AppSelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'children' | 'multiple' | 'size'> & {
  onChange?: ChangeEventHandler<HTMLSelectElement>;
  children?: ReactNode;
  /** Maximum visible height of the dropdown options list, in pixels. */
  menuMaxHeight?: number;
};

/** Drop-in replacement for native select. Keeps the familiar JSX option API while rendering a themed accessible dropdown. */
export const AppSelect: React.FC<AppSelectProps> = ({
  value,
  defaultValue,
  onChange,
  children,
  menuMaxHeight = 240,
  className,
  disabled,
  required,
  name,
  id,
  'aria-label': ariaLabel,
  ...rest
}) => {
  const generatedId = useId();
  const effectiveId = id ?? generatedId;
  const options = collectOptions(children);
  const selectedValue = String(value ?? defaultValue ?? '');
  const handleChange = (nextValue: string) => {
    if (!onChange) return;
    const target = { value: nextValue, name: name ?? '' } as HTMLSelectElement;
    onChange({ target, currentTarget: target } as unknown as React.ChangeEvent<HTMLSelectElement>);
  };


  return (
    <div className="min-w-0" data-select-id={effectiveId}>
      <StyledSelect
        value={selectedValue}
        options={options}
        onChange={handleChange}
        menuMaxHeight={menuMaxHeight}
        className={className ?? ''}
        id={effectiveId}
        ariaLabel={ariaLabel || 'Tanlov'}
        required={required}
        disabled={disabled}
        searchable={options.length > 8}
        placeholder={options.find((option) => option.value === '')?.label || 'Tanlang'}
      />
      {name && <input type="hidden" name={name} value={selectedValue} />}
      {required && <input aria-hidden="true" tabIndex={-1} value={selectedValue} onChange={() => undefined} onInvalid={(event) => { event.preventDefault(); document.getElementById(effectiveId)?.focus(); }} className="eduflow-select-required-proxy" required />}
    </div>
  );
};
