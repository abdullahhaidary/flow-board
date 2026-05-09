export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/40 px-4 py-12">
      <div className="mb-8 flex items-center gap-2 text-xl font-semibold">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-lg text-primary-foreground">
          F
        </span>
        FlowBoard
      </div>
      {children}
    </div>
  );
}
