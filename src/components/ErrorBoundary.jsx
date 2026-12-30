import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('Ilova xatoligi:', error, info);
  }

  handleReload = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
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
              maxWidth: '420px',
              width: '100%',
              background: '#11192a',
              border: '1px solid rgba(148,163,184,0.2)',
              borderRadius: '20px',
              padding: '24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
              Sahifani ochishda xatolik yuz berdi
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: '0.86rem',
                color: '#94a3b8',
                wordBreak: 'break-word'
              }}
            >
              {this.state.error?.message || 'Noma’lum xatolik'}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                border: 'none',
                borderRadius: '12px',
                padding: '12px 18px',
                background: '#14b8a6',
                color: '#ffffff',
                fontWeight: 600,
                fontSize: '0.95rem',
                cursor: 'pointer'
              }}
            >
              Qayta yuklash
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
