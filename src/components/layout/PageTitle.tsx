/** A page's name, then what it's for. */
export function PageTitle({
  title,
  children,
}: {
  title: string
  children?: React.ReactNode
}) {
  return (
    <header className="grid justify-items-start gap-4 px-1 pb-3 lg:pb-4">
      <h1 className="text-4xl leading-[1.1] font-bold tracking-[-0.03em] text-balance lg:text-5xl">
        {title}
      </h1>
      {children}
    </header>
  )
}
