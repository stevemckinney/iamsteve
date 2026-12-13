// Loupe trial: some of Loupe’s components, drawn with the site’s brand
import {
  Button,
  Dialog,
  DialogActions,
  DialogClose,
  DialogHeading,
  DialogTrigger,
  Modal,
  Switch,
  TextField,
} from '@parchment/loupe/ui'
import { ArrowRight, Magnifyingglass } from '@parchment/loupe/icons'
import SiteButton from '@/components/button'

const subheading =
  'font-display font-variation-bold text-lg lowercase text-heading mt-4'

export default function Loupe() {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display font-variation-bold text-2xl lowercase text-heading">
        Loupe
      </h2>
      <p className="text-ui-body max-w-lg">
        Components from Loupe, Parchment’s design library, in the site’s own
        brand.
      </p>

      <h3 className={subheading}>Buttons</h3>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary">Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="quiet">Quiet</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button variant="primary" end={<ArrowRight />}>
          Next
        </Button>
      </div>

      <h3 className={subheading}>The site’s button, mirrored</h3>
      <div className="flex flex-wrap items-center gap-6">
        <SiteButton theme="dandelion">subscribe</SiteButton>
        <Button variant="primary" className="site-button lowercase">
          Subscribe
        </Button>
        <Button variant="primary">Subscribe</Button>
      </div>
      <p className="text-ui-body text-sm max-w-lg">
        The site’s own, Loupe’s with the site’s tokens, then Loupe’s default.
      </p>

      <h3 className={subheading}>Fields</h3>
      <div className="flex max-w-sm flex-col gap-4">
        <TextField
          label="Search"
          placeholder="Search articles"
          start={<Magnifyingglass />}
        />
        <Switch>Dark mode</Switch>
      </div>

      <h3 className={subheading}>Dialog</h3>
      <div>
        <DialogTrigger>
          <Button variant="secondary">Open a dialog</Button>
          <Modal>
            <Dialog>
              <DialogHeading>Subscribe</DialogHeading>
              <p>A Loupe dialog, drawn with the site’s brand.</p>
              <DialogActions>
                <DialogClose>Cancel</DialogClose>
                <Button variant="primary" slot="close">
                  Subscribe
                </Button>
              </DialogActions>
            </Dialog>
          </Modal>
        </DialogTrigger>
      </div>
    </section>
  )
}
