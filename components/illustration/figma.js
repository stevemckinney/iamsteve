export default function Figma({
  width = 96,
  height = 96,
  className = '',
  ...props
}) {
  return (
    <svg
      width={width}
      height={height}
      fill="none"
      viewBox="0 0 96 96"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        className="illo-fill-surface"
        d="M18 78c0-8.284 6.716-15 15-15h15v15c0 8.284-6.716 15-15 15-8.284 0-15-6.716-15-15Z"
      />
      <path
        className="illo-fill-surface-150"
        fillRule="evenodd"
        d="M18.132 76A15.134 15.134 0 0 0 18 78c0 8.284 6.716 15 15 15 8.284 0 15-6.716 15-15v-4c0 8.284-6.716 15-15 15-7.606 0-13.89-5.662-14.868-13Z"
        clipRule="evenodd"
      />
      <path
        className="illo-fill-foreground"
        fillRule="evenodd"
        d="M33 63c-8.284 0-15 6.716-15 15 0 .678.045 1.346.132 2C19.11 72.661 25.394 67 33 67h15v-4H33Z"
        clipRule="evenodd"
      />
      <path
        className="illo-stroke-border"
        strokeWidth="2"
        d="M18 78c0-8.284 6.716-15 15-15h15v15c0 8.284-6.716 15-15 15-8.284 0-15-6.716-15-15Z"
      />
      <path
        className="illo-fill-surface"
        d="M18 18c0-8.284 6.716-15 15-15h15v30H33c-8.284 0-15-6.716-15-15Z"
      />
      <path
        className="illo-fill-surface-150"
        fillRule="evenodd"
        d="M18.132 16A15.134 15.134 0 0 0 18 18c0 8.284 6.716 15 15 15h15v-4H33c-7.606 0-13.89-5.662-14.868-13Z"
        clipRule="evenodd"
      />
      <path
        className="illo-fill-foreground"
        fillRule="evenodd"
        d="M33 3c-8.284 0-15 6.716-15 15 0 .678.045 1.346.132 2C19.11 12.661 25.394 7 33 7h15V3H33Z"
        clipRule="evenodd"
      />
      <path
        className="illo-stroke-border"
        strokeWidth="2"
        d="M18 18c0-8.284 6.716-15 15-15h15v30H33c-8.284 0-15-6.716-15-15Z"
      />
      <path
        className="illo-fill-surface"
        d="M78 18c0-8.284-6.716-15-15-15H48v30h15c8.284 0 15-6.716 15-15Z"
      />
      <path
        className="illo-fill-surface-150"
        fillRule="evenodd"
        d="M77.868 16c.087.654.132 1.322.132 2 0 8.284-6.716 15-15 15H48v-4h15c7.606 0 13.89-5.662 14.868-13Z"
        clipRule="evenodd"
      />
      <path
        className="illo-fill-foreground"
        fillRule="evenodd"
        d="M63 3c8.284 0 15 6.716 15 15 0 .678-.045 1.346-.132 2C76.89 12.661 70.606 7 63 7H48V3h15Z"
        clipRule="evenodd"
      />
      <path
        className="illo-stroke-border"
        strokeWidth="2"
        d="M78 18c0-8.284-6.716-15-15-15H48v30h15c8.284 0 15-6.716 15-15Z"
      />
      <path
        className="illo-fill-surface"
        d="M18 48c0-8.284 6.716-15 15-15h15v30H33c-8.284 0-15-6.716-15-15Z"
      />
      <path
        className="illo-fill-surface-150"
        fillRule="evenodd"
        d="M18.132 46A15.134 15.134 0 0 0 18 48c0 8.284 6.716 15 15 15h15v-4H33c-7.606 0-13.89-5.661-14.868-13Z"
        clipRule="evenodd"
      />
      <path
        className="illo-fill-foreground"
        fillRule="evenodd"
        d="M33 33c-8.284 0-15 6.716-15 15 0 .678.045 1.346.132 2C19.11 42.661 25.394 37 33 37h15v-4H33Z"
        clipRule="evenodd"
      />
      <path
        className="illo-stroke-border"
        strokeWidth="2"
        d="M18 48c0-8.284 6.716-15 15-15h15v30H33c-8.284 0-15-6.716-15-15Z"
      />
      <path
        className="illo-fill-surface"
        d="M48 48c0-8.284 6.716-15 15-15 8.284 0 15 6.716 15 15 0 8.284-6.716 15-15 15-8.284 0-15-6.716-15-15Z"
      />
      <path
        className="illo-fill-surface-150"
        fillRule="evenodd"
        d="M48.132 46A15.134 15.134 0 0 0 48 48c0 8.284 6.716 15 15 15 8.284 0 15-6.716 15-15 0-.678-.045-1.346-.132-2C76.89 53.339 70.606 59 63 59c-7.606 0-13.89-5.661-14.868-13Z"
        clipRule="evenodd"
      />
      <path
        className="illo-fill-foreground"
        fillRule="evenodd"
        d="M63 33c-8.284 0-15 6.716-15 15 0 .678.045 1.346.132 2C49.11 42.661 55.394 37 63 37c7.606 0 13.89 5.661 14.868 13 .087-.654.132-1.322.132-2 0-8.284-6.716-15-15-15Z"
        clipRule="evenodd"
      />
      <rect
        width="30"
        height="30"
        x="48"
        y="33"
        className="illo-stroke-border"
        strokeWidth="2"
        rx="15"
      />
    </svg>
  )
}
