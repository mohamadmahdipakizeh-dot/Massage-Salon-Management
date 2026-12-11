interface ChevronIconProps {
  // The way the arrow points on screen.
  direction: 'left' | 'right'
}

// A small arrow for the previous/next buttons of the period picker. It is
// drawn as an SVG so it points the same way in the right-to-left page.
function ChevronIcon({ direction }: ChevronIconProps) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={direction === 'right' ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} />
    </svg>
  )
}

export default ChevronIcon
