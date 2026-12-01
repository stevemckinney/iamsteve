import {
  BubbleLeft,
  ChevronLeftForwardslashChevronRight,
  Component,
  Star,
  Xmark,
  Plus,
} from '@parchment/loupe/icons'
import {
  Button,
  DialogActions,
  DialogHeading,
  Drawer,
  GridList,
  GridListItem,
  SearchField,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from '@parchment/loupe/ui'
import { useState, type ReactNode } from 'react'
import {
  defaults,
  options,
  specs,
  type ComponentSpec,
  type Found,
  type PropSpec,
  type Value,
  type Values,
} from './editor/components'

const glyphs: Record<string, ReactNode> = {
  Icon: <Star />,
  Chat: <BubbleLeft />,
  CodeFigure: <ChevronLeftForwardslashChevronRight />,
}

// The site’s icons, at each size it draws them, for the icon picker
const svgs = import.meta.glob(
  ['../../public/icon/16/*.svg', '../../public/icon/24/*.svg'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  }
) as Record<string, string>
const icons: Record<string, Record<string, string>> = {}
for (const [file, svg] of Object.entries(svgs)) {
  const [, size, name] = file.match(/\/(\d+)\/([^/]+)\.svg$/)!
  ;(icons[size] ??= {})[name] = svg
}

interface Props {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  // The component being changed, or none for a new one
  editing: Found | null
  onSubmit: (spec: ComponentSpec, values: Values) => void
}

export function InsertSheet({
  isOpen,
  onOpenChange,
  editing,
  onSubmit,
}: Props) {
  // A fresh form each time it opens, with what’s being changed in it. What’s
  // in it stays as it slides away, as on a phone the sheet moves by
  // scrolling, and one that empties as it goes stops short of closing
  const [opened, setOpened] = useState({ isOpen, editing, count: 0 })
  if (isOpen !== opened.isOpen)
    setOpened(
      isOpen
        ? { isOpen, editing, count: opened.count + 1 }
        : { ...opened, isOpen }
    )

  return (
    <Drawer
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      position="bottom"
      aria-label="Insert a component"
    >
      <Sheet
        key={opened.count}
        editing={opened.editing}
        onSubmit={onSubmit}
        onClose={() => onOpenChange(false)}
      />
    </Drawer>
  )
}

function Sheet({
  editing,
  onSubmit,
  onClose,
}: {
  editing: Found | null
  onSubmit: Props['onSubmit']
  onClose: () => void
}) {
  const [spec, setSpec] = useState<ComponentSpec | null>(editing?.spec ?? null)
  const [values, setValues] = useState<Values | null>(editing?.values ?? null)

  if (!spec || !values) {
    return (
      <>
        <DialogHeading>Insert</DialogHeading>
        <GridList
          aria-label="Components"
          className="mt-4 -mx-3"
          onAction={(key) => {
            const chosen = specs.find((item) => item.name === key)!
            setSpec(chosen)
            setValues(defaults(chosen))
          }}
        >
          {specs.map((item) => (
            <GridListItem key={item.name} id={item.name} textValue={item.label}>
              <span className="flex items-center gap-3 text-body">
                <span className="text-muted">
                  {glyphs[item.name] ?? <Component />}
                </span>
                {item.label}
              </span>
            </GridListItem>
          ))}
        </GridList>
      </>
    )
  }

  const setProp = (name: string, value: Value) =>
    setValues({ ...values, props: { ...values.props, [name]: value } })
  const content = spec.content

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit(spec, values)
        onClose()
      }}
    >
      <DialogHeading>{spec.label}</DialogHeading>
      <div className="mt-4 flex flex-col gap-4">
        {spec.props.map((prop) => (
          <Field
            key={prop.name}
            prop={prop}
            value={values.props[prop.name]}
            onChange={(value) => setProp(prop.name, value)}
            size={String(values.props.size ?? 24)}
          />
        ))}

        {content?.type === 'code' && (
          <TextField
            label="Code"
            isMultiline
            rows={6}
            value={values.code ?? ''}
            onChange={(code) => setValues({ ...values, code })}
            className="[--typeface-body:var(--typeface-mono)]"
          />
        )}

        {content?.type === 'list' && (
          <fieldset className="flex flex-col gap-3">
            <legend className="pb-1.5 text-control">{content.label}</legend>
            {(values.items ?? []).map((item, index) => {
              const change = (next: Partial<typeof item>) =>
                setValues({
                  ...values,
                  items: values.items!.map((each, at) =>
                    at === index ? { ...each, ...next } : each
                  ),
                })
              return (
                <div
                  key={index}
                  className="flex flex-col gap-2 rounded-lg bg-bleed/4 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    {content.props.map((prop) => (
                      <Choice
                        key={prop.name}
                        prop={prop}
                        value={item.props[prop.name]}
                        onChange={(value) =>
                          change({
                            props: { ...item.props, [prop.name]: value },
                          })
                        }
                      />
                    ))}
                    <Button
                      variant="ghost"
                      size="small"
                      aria-label={`Remove message ${index + 1}`}
                      onPress={() =>
                        setValues({
                          ...values,
                          items: values.items!.filter((_, at) => at !== index),
                        })
                      }
                    >
                      <Xmark />
                    </Button>
                  </div>
                  <TextField
                    aria-label={`Message ${index + 1}`}
                    isMultiline
                    rows={2}
                    value={item.text}
                    onChange={(text) => change({ text })}
                  />
                </div>
              )
            })}
            <Button
              variant="secondary"
              size="small"
              start={<Plus />}
              className="self-start"
              onPress={() =>
                setValues({
                  ...values,
                  items: [...(values.items ?? []), defaults(spec).items![0]],
                })
              }
            >
              Add a message
            </Button>
          </fieldset>
        )}
      </div>
      <DialogActions>
        <Button variant="secondary" onPress={onClose}>
          Cancel
        </Button>
        <Button variant="primary" type="submit">
          {editing
            ? `Update ${spec.label.toLowerCase()}`
            : `Insert ${spec.label.toLowerCase()}`}
        </Button>
      </DialogActions>
    </form>
  )
}

function Field({
  prop,
  value,
  onChange,
  size,
}: {
  prop: PropSpec
  value: Value | undefined
  onChange: (value: Value) => void
  size: string
}) {
  if (prop.type === 'icon')
    return (
      <IconPicker value={String(value ?? '')} size={size} onChange={onChange} />
    )
  if (prop.type === 'choice')
    return <Choice prop={prop} value={value} onChange={onChange} label />
  return (
    <TextField
      label={prop.label}
      value={String(value ?? '')}
      onChange={onChange}
    />
  )
}

function Choice({
  prop,
  value,
  onChange,
  label,
}: {
  prop: PropSpec
  value: Value | undefined
  onChange: (value: Value) => void
  label?: boolean
}) {
  const choices = options(prop)
  return (
    <div className="flex flex-col gap-1.5">
      {label && <span className="text-control">{prop.label}</span>}
      <ToggleButtonGroup
        aria-label={prop.label}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[String(value ?? prop.default ?? '')]}
        onSelectionChange={(keys) => {
          const key = [...keys][0]
          const choice = choices.find(
            (option) => String(option.value) === String(key)
          )
          if (choice) onChange(choice.value)
        }}
      >
        {choices.map((option) => (
          <ToggleButton key={String(option.value)} id={String(option.value)}>
            {option.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </div>
  )
}

function IconPicker({
  value,
  size,
  onChange,
}: {
  value: string
  size: string
  onChange: (value: Value) => void
}) {
  const [search, setSearch] = useState('')
  const available = Object.keys(icons[size] ?? {}).sort()
  const shown = available.filter((name) =>
    name.includes(search.trim().toLowerCase())
  )
  return (
    <div className="flex flex-col gap-2">
      <SearchField
        aria-label="Search icons"
        value={search}
        onChange={setSearch}
      />
      <GridList
        aria-label="Icons"
        layout="grid"
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={value ? [value] : []}
        onSelectionChange={(keys) => {
          const key = [...keys][0]
          if (key) onChange(String(key))
        }}
        className="max-h-56 grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] overflow-y-auto"
      >
        {shown.map((name) => (
          <GridListItem key={name} id={name} textValue={name} className="p-2">
            <span className="flex flex-col items-center gap-1">
              <span
                aria-hidden
                className="icon flex size-6 items-center justify-center [&_svg]:size-full"
                dangerouslySetInnerHTML={{ __html: icons[size][name] }}
              />
              <span className="w-full truncate text-center text-label text-muted">
                {name}
              </span>
            </span>
          </GridListItem>
        ))}
      </GridList>
    </div>
  )
}
