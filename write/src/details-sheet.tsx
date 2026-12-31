import {
  Button,
  DialogActions,
  DialogHeading,
  Drawer,
  FileTrigger,
  Label,
  ListBoxItem,
  Select,
  TextField,
} from '@parchment/loupe/ui'
import { useState } from 'react'
import categories from '../../content/categories'
import { missingFrom } from '../shared/details'
import type { Kind } from '../shared/kinds'
import { slugify } from '../shared/slug'
import type { Details, NoteData } from '../shared/types'
import { accepted, imageSource } from './editor/images'

export type Change = Partial<Details & Pick<NoteData, 'fileroot'>>

interface Props {
  kind: Kind
  isOpen: boolean
  // Opened by Publish, as something it needs is missing
  asked: boolean
  data: NoteData
  title: string
  // Its address is settled once it’s live
  isLive: boolean
  onChange: (change: Change) => void
  uploadImage: (file: File) => Promise<string>
  onClose: () => void
}

// What a post or guide has beside its title and text. Each change goes into the post as
// it’s made, as its text does, so closing the sheet loses nothing
export function DetailsSheet({
  kind,
  isOpen,
  asked,
  data,
  title,
  isLive,
  onChange,
  uploadImage,
  onClose,
}: Props) {
  const isPost = kind === 'post'
  const missing = missingFrom(data)
  return (
    <Drawer
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      position="bottom"
      aria-label="Details"
    >
      <DialogHeading>Details</DialogHeading>
      <div className="mt-4 flex flex-col gap-4">
        {isPost && (
          <Select
            label="Category"
            placeholder="Choose one or more"
            selectionMode="multiple"
            value={data.categories ?? []}
            // In the site’s order, which has Design before what’s in it. The
            // first is the one it suggests other posts by
            onChange={(keys) =>
              onChange({
                categories: categories
                  .map((category) => category.title)
                  .filter((name) => keys.includes(name)),
              })
            }
            isInvalid={asked && missing.category}
            errorMessage="Choose a category"
          >
            {categories.map(({ title: name }) => (
              <ListBoxItem key={name} id={name}>
                {name}
              </ListBoxItem>
            ))}
          </Select>
        )}
        <TextField
          label="Summary"
          isMultiline
          rows={3}
          value={data.summary ?? ''}
          onChange={(summary) => onChange({ summary })}
          isInvalid={asked && missing.summary}
          errorMessage="Write a summary, which shows under the title"
        />
        {isPost && (
          <TextField
            label="Search description"
            isMultiline
            rows={3}
            placeholder={data.summary ?? ''}
            value={data.metadesc ?? ''}
            onChange={(metadesc) => onChange({ metadesc })}
          />
        )}
        {isPost && !isLive && (
          <TextField
            label="Address"
            placeholder={slugify(title)}
            value={data.fileroot ?? ''}
            onChange={(fileroot) => onChange({ fileroot })}
            onBlur={() =>
              data.fileroot && onChange({ fileroot: slugify(data.fileroot) })
            }
          />
        )}
        {isPost && (
          <Picture
            src={data.large}
            onChange={(src) => onChange({ large: src, medium: src })}
            uploadImage={uploadImage}
          />
        )}
      </div>
      <DialogActions>
        <Button variant="primary" onPress={onClose}>
          Done
        </Button>
      </DialogActions>
    </Drawer>
  )
}

// The post and its cards show the same shape, so one image does for both
function Picture({
  src,
  onChange,
  uploadImage,
}: {
  src?: string
  onChange: (src: string) => void
  uploadImage: (file: File) => Promise<string>
}) {
  const [adding, setAdding] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function add(file: File | undefined) {
    if (!file) return
    setAdding(true)
    setProblem(null)
    try {
      onChange(await uploadImage(file))
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error))
    } finally {
      setAdding(false)
    }
  }

  return (
    <div role="group" aria-label="Featured image" className="flex flex-col">
      <Label elementType="span" aria-hidden className="pb-1.5">
        Featured image
      </Label>
      {src && (
        <img
          src={imageSource(src)}
          alt=""
          className="mb-3 aspect-[1.6] w-full rounded-lg bg-bleed/4 object-cover"
        />
      )}
      <div className="flex gap-2">
        <FileTrigger
          acceptedFileTypes={[...accepted, 'image/svg+xml']}
          onSelect={(files) => void add(files?.[0])}
        >
          <Button variant="secondary" isPending={adding}>
            {src ? 'Replace' : 'Choose an image'}
          </Button>
        </FileTrigger>
        {src && (
          <Button variant="secondary" onPress={() => onChange('')}>
            Remove
          </Button>
        )}
      </div>
      {problem && (
        <p role="alert" className="pt-1.5 text-label text-danger">
          {problem}
        </p>
      )}
    </div>
  )
}
