import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, componentStack: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('Ilova xatoligi:', error, info);
    this.setState({ componentStack: info?.componentStack || '' });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      const err = this.state.error;
      const errName = err?.name || typeof err;
      const errMsg = err?.message || (err ? String(err) : 'Noma’lum xatolik');
      const errStack = err?.stack ? String(err.stack).split('\n').slice(0, 6).join('\n') : '';
      const compStack = this.state.componentStack
        ? this.state.componentStack.split('\n').slice(0, 5).join('\n')
        : '';

      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            padding: '20px',
            background: '#0b1120',
            color: '#f1f5f9',
            fontFamily: 'system-ui, -apple-system, sans-serif'
          }}
        >
          <div
            style={{
              maxWidth: '460px',
              width: '100%',
              background: '#11192a',
              border: '1px solid rgba(148,163,184,0.2)',
              borderRadius: '20px',
              padding: '22px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>
              Sahifani ochishda xatolik yuz berdi
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: '0.84rem',
                color: '#fda4af',
                wordBreak: 'break-word'
              }}
            >
              <strong>{errName}:</strong> {errMsg}
            </p>
            {(errStack || compStack) && (
              <pre
                style={{
                  margin: 0,
                  padding: '10px',
                  borderRadius: '10px',
                  background: '#0b1120',
                  color: '#94a3b8',
                  fontSize: '0.7rem',
                  textAlign: 'left',
                  overflowX: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word'
                }}
              >
                {errStack}
                {compStack ? `\n${compStack}` : ''}
              </pre>
            )}
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={this.handleReload}
                style={{
                  flex: 1,
                  border: 'none',
                  borderRadius: '12px',
                  padding: '12px 16px',
                  background: '#14b8a6',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.92rem',
                  cursor: 'pointer'
                }}
              >
                Qayta yuklash
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                style={{
                  flex: 1,
                  border: '1px solid rgba(148,163,184,0.3)',
                  borderRadius: '12px',
                  padding: '12px 16px',
                  background: 'transparent',
                  color: '#f1f5f9',
                  fontWeight: 600,
                  fontSize: '0.92rem',
                  cursor: 'pointer'
                }}
              >
                Bosh sahifa
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
