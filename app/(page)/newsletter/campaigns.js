import Date from '@/components/date'
import Icon from '@/components/icon'
import { getSentCampaigns } from '@/lib/newsletter'

const Campaigns = async () => {
  const { campaigns } = await getSentCampaigns()

  if (!campaigns || campaigns.length === 0) {
    return <p className="text-lg">There are no previous issues</p>
  }

  return (
    <ul className="flex flex-col -my-2">
      {campaigns.map((campaign) => (
        <li
          key={campaign.id}
          className="not-first:border-t not-first:border-neutral-01-200"
        >
          <div className="flex justify-between py-2 text-lg text-emphasis">
            {campaign.subject}{' '}
            <span className="flex items-center leading-none gap-2 text-base">
              <Date
                dateString={campaign.sent_at}
                className="font-ui lowercase text-neutral-01-400 dark:text-fern-400"
              />
              <Icon
                icon="arrow-right"
                className="text-neutral-01-400 dark:text-fern-400 relative -top-px"
                size={16}
              />
            </span>
          </div>
        </li>
      ))}
    </ul>
  )
}

export default Campaigns
