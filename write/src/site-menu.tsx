import { ChevronDown } from '@parchment/loupe/icons'
import { Button, Menu, MenuItem, MenuTrigger } from '@parchment/loupe/ui'
import { kindsOf, sites, type SiteId } from '../shared/kinds'
import { SiteMark } from './icons'
import { switchTo } from './router'
import { listOf } from './routes'

// Which site’s writing shows, with the way to another’s
export function SiteMenu({ site }: { site: SiteId }) {
  return (
    <MenuTrigger>
      <Button
        variant="ghost"
        aria-label={`Site: ${sites[site].name}`}
        className="-ms-2 gap-1 px-2"
      >
        <SiteMark site={site} />
        <ChevronDown className="text-muted" />
      </Button>
      <Menu
        placement="bottom start"
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[site]}
        onAction={(key) => {
          if (key !== site) switchTo(listOf[kindsOf(key as SiteId)[0]])
        }}
      >
        {(Object.keys(sites) as SiteId[]).map((each) => (
          <MenuItem key={each} id={each} textValue={sites[each].name}>
            <SiteMark site={each} />
            {sites[each].name}
          </MenuItem>
        ))}
      </Menu>
    </MenuTrigger>
  )
}
