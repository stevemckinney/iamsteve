import Date from '@/components/date'
import Link from '@/components/link'

// A tweet, kept in the page as it was when it went in. Nothing comes from X
// when it's read, so it shows straight away, and it stays if the tweet goes
const Tweet = ({ url, author, handle, date, children }) => {
  return (
    <figure className="not-prose my-6 rounded-2xl bg-surface p-4 shadow-placed">
      <figcaption className="flex flex-wrap items-baseline gap-x-2 text-base">
        <span className="font-medium text-heading">{author}</span>
        <Link
          href={`https://x.com/${handle}`}
          className="text-body/60 hover:text-link-hover transition duration-200 ease-out"
        >
          @{handle}
        </Link>
      </figcaption>
      <blockquote
        cite={url}
        className="mt-2 [&>p]:mb-0 [&>p+p]:mt-2 [&>p]:text-heading"
      >
        {children}
      </blockquote>
      {date && (
        <Link
          href={url}
          className="mt-3 inline-block text-sm text-body/60 hover:text-link-hover transition duration-200 ease-out"
        >
          <Date dateString={date} className="" />
        </Link>
      )}
    </figure>
  )
}

export default Tweet
