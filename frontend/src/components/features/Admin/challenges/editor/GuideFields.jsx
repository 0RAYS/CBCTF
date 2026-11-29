import { IconPlus, IconTrash } from '@tabler/icons-react';
import Button from '@/components/common/Button';
import FieldHint from '@/components/features/Admin/challenges/editor/FieldHint.jsx';
import {
  inputBaseClass,
  selectClass,
  textareaClass,
} from '@/components/features/Admin/challenges/editor/editorStyles.js';

export function GuideListHeader({ title, addLabel, onAdd, disabled = false, hint }) {
  return (
    <div className="flex justify-between items-center gap-2 pt-2">
      <span className="flex items-center gap-1.5 text-xs font-mono text-neutral-400">
        {title}
        {hint && <FieldHint field={hint} />}
      </span>
      <Button
        variant="ghost"
        size="sm"
        align="icon-left"
        icon={<IconPlus size={12} />}
        className="!bg-transparent !text-geek-400 hover:!text-geek-300 !text-xs !h-8"
        disabled={disabled}
        onClick={onAdd}
      >
        {addLabel}
      </Button>
    </div>
  );
}

export function IconButton({ onClick }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="!bg-transparent !text-red-400 hover:!text-red-300 !w-8 !h-10"
      onClick={onClick}
    >
      <IconTrash size={14} />
    </Button>
  );
}

export function GuideField({ label, children, hint }) {
  return (
    <label className="block space-y-1">
      <span className="flex items-center gap-1.5 text-[11px] font-mono text-neutral-500">
        {label}
        {hint && <FieldHint field={hint} />}
      </span>
      {children}
    </label>
  );
}

export function GuideErrors({ errors }) {
  if (!errors?.length) return null;
  return (
    <div className="mt-1 space-y-1">
      {errors.map((error, index) => (
        <div key={index} className="text-[11px] font-mono text-red-300">
          {error}
        </div>
      ))}
    </div>
  );
}

export function GuideInput({ label, value, onChange, placeholder, required, errors, multiline = false, hint }) {
  const Input = multiline ? 'textarea' : 'input';
  return (
    <GuideField label={label} hint={hint}>
      <Input
        className={multiline ? textareaClass : inputBaseClass}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      <GuideErrors errors={errors} />
    </GuideField>
  );
}

export function GuideBoolean({ label, value, onChange, hint }) {
  return (
    <GuideField label={label} hint={hint}>
      <select
        className={selectClass}
        value={value ? 'true' : 'false'}
        onChange={(e) => onChange(e.target.value === 'true')}
      >
        <option value="false">false</option>
        <option value="true">true</option>
      </select>
    </GuideField>
  );
}

export function GuideStringList({ label, placeholder, values = [], onChange, addLabel, errors, hint }) {
  return (
    <div className="space-y-2">
      <GuideListHeader title={label} addLabel={addLabel} hint={hint} onAdd={() => onChange([...values, ''])} />
      {values.map((value, index) => (
        <div key={index} className="grid grid-cols-[1fr_32px] gap-2">
          <input
            className={inputBaseClass}
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(values.map((item, i) => (i === index ? e.target.value : item)))}
          />
          <IconButton onClick={() => onChange(values.filter((_, i) => i !== index))} />
        </div>
      ))}
      <GuideErrors errors={errors} />
    </div>
  );
}
