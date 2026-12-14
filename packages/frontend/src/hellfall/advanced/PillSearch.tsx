import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { TextInput, FormField, Pill } from '@workday/canvas-kit-react';
import { createStencil, createStyles } from '@workday/canvas-kit-styling';
import {
  createStenciledButtonDiv,
  createStyledDiv,
  createStyledTertiaryButton,
  StenciledButtonDivProps,
} from '../../styling';

type Props = {
  possibleValues?: readonly string[];
  values: readonly string[];
  label?: string;
  id?: string;
  disabled?: boolean;
  hideLabel?: boolean;
  fullWidth?: boolean;
  changed?: boolean;
  invalid?: boolean;
  allowDuplicates?: boolean;
  onChange: (value: string[]) => void;
};

export const PillSearch = ({
  possibleValues = [],
  values,
  label,
  id,
  disabled,
  hideLabel,
  fullWidth,
  changed,
  invalid,
  allowDuplicates = false,
  onChange,
}: Props) => {
  const nonEmptyPossibleValues = useMemo(() => possibleValues.filter(Boolean), [possibleValues]);
  const [menuItems, setMenuItems] = useState<string[]>(nonEmptyPossibleValues);
  const [selectedValues, setSelectedValues] = useState<readonly string[]>(values);
  const [searchValue, setSearchValue] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | undefined>();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  useEffect(() => {
    const dropdownElement = dropdownRef.current;
    if (focusedIndex !== undefined && itemRefs.current.has(focusedIndex)) {
      const itemElement = itemRefs.current.get(focusedIndex);
      if (itemElement && dropdownElement) {
        const itemRect = itemElement.getBoundingClientRect();
        const dropdownRect = dropdownElement.getBoundingClientRect();
        if (itemRect.bottom > dropdownRect.bottom - 4) {
          const scrollOffset = itemRect.bottom - dropdownRect.bottom + 8;
          dropdownElement.scrollTop = Math.min(
            dropdownElement.scrollTop + scrollOffset,
            dropdownElement.scrollHeight - dropdownRect.height
          );
        } else if (itemRect.top < dropdownRect.top + 4) {
          const scrollOffset = dropdownRect.top - itemRect.top + 8;
          dropdownElement.scrollTop = Math.max(dropdownElement.scrollTop - scrollOffset, 0);
        }
        return;
      }
    }
    if (dropdownElement && dropdownElement.scrollTop) {
      dropdownElement.scrollTop = 0;
    }
  }, [focusedIndex]);

  useEffect(() => {
    setSelectedValues(values);
  }, [values]);

  useEffect(() => {
    if (!searchValue) {
      setMenuItems(nonEmptyPossibleValues);
    }
  }, [nonEmptyPossibleValues, searchValue]);

  const filter = (event: ChangeEvent<HTMLInputElement>) => {
    // Doing this here instead of in useEffect loop for performance reasons
    const value = event.target.value;
    setSearchValue(value);
    const filteredValues = [
      ...nonEmptyPossibleValues
        .filter(entry => entry.toLowerCase().includes(value.toLowerCase()))
        .filter(entry => allowDuplicates || !selectedValues.includes(entry)),
    ].filter(Boolean);

    setMenuItems(filteredValues.length ? filteredValues : value.trim() ? [value.trim()] : []);
    setIsOpen(true);
    setFocusedIndex(undefined);
  };

  const addSelection = (value: string) => {
    if (disabled) return;
    const trimmed = value.trim();
    if (trimmed && (allowDuplicates || !selectedValues.includes(trimmed))) {
      const newSelected = [...selectedValues, trimmed];
      setSelectedValues(newSelected);
      onChange(newSelected);
    }
    setSearchValue('');
    setMenuItems(nonEmptyPossibleValues);
    setIsOpen(false);
    setFocusedIndex(undefined);
    searchRef.current?.focus();
  };

  const removeSelection = (index: number) => {
    if (disabled) return;
    const newSelected = selectedValues.filter((_, i) => i !== index);
    setSelectedValues(newSelected);
    onChange(newSelected);

    // Refresh menu items when removing
    const filtered = nonEmptyPossibleValues
      .filter(entry => entry.toLowerCase().includes(searchValue.toLowerCase()))
      .filter(entry => allowDuplicates || !newSelected.includes(entry));
    setMenuItems(filtered.length ? filtered : searchValue.trim() ? [searchValue.trim()] : []);
  };
  const clearAll = () => {
    if (disabled) return;
    setSelectedValues([]);
    setSearchValue('');
    setMenuItems(nonEmptyPossibleValues);
    onChange([]);
    setIsOpen(false);
    setFocusedIndex(undefined);
    searchRef.current?.focus();
  };
  const filteredItems =
    !allowDuplicates && selectedValues.length
      ? menuItems.filter(entry => !selectedValues.includes(entry))
      : menuItems;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (focusedIndex != undefined && filteredItems[focusedIndex]) {
        addSelection(filteredItems[focusedIndex]);
      } else {
        addSelection(searchValue);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedIndex(prev =>
        prev === undefined || prev === filteredItems.length - 1 ? 0 : prev + 1
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedIndex(prev =>
        prev === undefined || prev === 0 ? filteredItems.length - 1 : prev - 1
      );
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setFocusedIndex(undefined);
    }
  };
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setFocusedIndex(undefined);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const inputStyle = useMemo(
    () => ({
      ...(fullWidth ? { width: '100%' } : {}),
      ...(changed
        ? { borderColor: '#888', backgroundColor: '#ffe' }
        : invalid
        ? { borderColor: '#c00' }
        : {}),
    }),
    [fullWidth, changed, invalid]
  );

  const content = (
    <>
      <div
        ref={containerRef}
        style={{ position: 'relative', width: fullWidth ? '100%' : undefined }}
      >
        <TextInput
          id={id}
          className={textInputStyles}
          style={inputStyle}
          ref={searchRef}
          disabled={disabled}
          onFocus={() => {
            if (!disabled) {
              setIsOpen(true);
            }
          }}
          onChange={filter}
          value={searchValue}
          onKeyDown={handleKeyDown}
        />
        {isOpen && !disabled && (filteredItems.length > 0 || Boolean(searchValue.trim())) && (
          <DropdownContainer ref={dropdownRef} style={fullWidth ? { width: '100%' } : undefined}>
            {filteredItems.map((item, index) => {
              return (
                <DropdownItem
                  key={item}
                  type="button"
                  style={fullWidth ? { width: '100%' } : undefined}
                  onClick={() => addSelection(item)}
                  ref={el => {
                    if (el) {
                      itemRefs.current.set(index, el);
                    } else {
                      itemRefs.current.delete(index);
                    }
                  }}
                  isFocused={focusedIndex === index}
                  onMouseEnter={() => setFocusedIndex(index)}
                  onMouseLeave={() => setFocusedIndex(undefined)}
                >
                  {item}
                </DropdownItem>
              );
            })}
          </DropdownContainer>
        )}
      </div>
      <PillContainer>
        {selectedValues.map((entry, index) => {
          return (
            <Pill key={`${entry}-${index}`} variant={disabled ? 'readOnly' : 'removable'}>
              <Pill.Label color={entry.startsWith('!') ? 'RED' : 'GREEN'}>{entry}</Pill.Label>
              {!disabled && <Pill.IconButton onClick={() => removeSelection(index)} />}
            </Pill>
          );
        })}
        {!disabled && selectedValues.length > 0 && (
          <ClearButton
            type="button"
            onClick={() => {
              clearAll();
            }}
          >
            Clear selections ({selectedValues.length})
          </ClearButton>
        )}
      </PillContainer>
    </>
  );

  if (hideLabel) {
    return content;
  }

  return (
    <FormField cs={formFieldStyles}>
      {label && <FormField.Label>{label}</FormField.Label>}
      {content}
    </FormField>
  );
};

const formFieldStyles = createStyles({ marginBottom: 0 });
const textInputStyles = createStyles({
  marginLeft: '0px',
  width: '275px',
});

const cardStyles = createStyles({
  overflow: 'hidden',
  borderTopLeftRadius: '0px',
  borderTopRightRadius: '0px',
  top: '-1',
  marginTop: '-4px',
  marginBottom: '-4px',
});

const pillContainerStyles = createStyles({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '4px',
  marginBottom: '8px',
  marginTop: '8px',
});
const PillContainer = createStyledDiv(pillContainerStyles, 'PillContainer');

const dropdownContainerStyles = createStyles({
  position: 'absolute',
  top: '100%',
  left: 0,
  right: 0,
  width: '275px',
  maxHeight: '200px',
  overflowY: 'auto',
  backgroundColor: 'white',
  border: '1px solid #ccc',
  borderRadius: '4px',
  marginTop: '0px',
  marginBottom: '0px',
  zIndex: 1000,
  overflowX: 'hidden',
  boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
});
const DropdownContainer = createStyledDiv(dropdownContainerStyles, 'DropdownContainer');

const dropdownItemStencil = createStencil({
  vars: {},
  base: {
    padding: '8px 16px',
    cursor: 'pointer',
    width: '275px',
    backgroundColor: 'transparent',
    border: '0',
    // alignContent:'left',
    // alignItems:'left',
    textAlign: 'left',
    overflowX: 'hidden',
  },
  modifiers: {
    isFocused: {
      true: {
        backgroundColor: 'var(--cnvs-brand-primary-base)',
        color: 'var(--cnvs-brand-primary-accent)',
      },
    },
  },
});
interface DropdownItemProps extends StenciledButtonDivProps {
  isFocused?: boolean;
}
const DropdownItem = createStenciledButtonDiv<DropdownItemProps>(
  dropdownItemStencil,
  'DropdownItem'
);

const clearButtonStyles = createStyles({ height: 'auto' });
const ClearButton = createStyledTertiaryButton(clearButtonStyles, 'ClearButton');
