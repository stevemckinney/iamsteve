import NewsletterForm from '@/components/newsletter-form'
import { getNewsletterCount } from '@/lib/newsletter'

const roundDownToNearest10 = (num) => Math.floor(num / 10) * 10

export default async function Newsletter({ className, unique }) {
  const { count } = await getNewsletterCount()
  const roundedCount = roundDownToNearest10(count)

  return (
    <NewsletterForm
      className={className}
      unique={unique}
      initialCount={roundedCount}
    />
  )
}
