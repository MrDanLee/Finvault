export default function HomePage() {
  return (
    <main
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        gap: '1rem',
        textAlign: 'center',
      }}
    >
      <h1 style={{ fontSize: '2.5rem' }}>🏦 FinVault</h1>
      <p style={{ opacity: 0.7 }}>Sistema Fintech de Pagos y Analíticas</p>
    </main>
  );
}
