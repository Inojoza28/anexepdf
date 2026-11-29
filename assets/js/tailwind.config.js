    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          fontFamily: {
            sans: [
              'Inter',
              '-apple-system',
              'BlinkMacSystemFont',
              '"SF Pro Display"',
              '"SF Pro Text"',
              '"Segoe UI"',
              'Roboto',
              'Helvetica',
              'Arial',
              'sans-serif',
            ],
          },
          colors: {
            apple: {
              bg: '#F5F5F7',
              card: '#FFFFFF',
              text: '#1D1D1F',
              secondary: '#86868B',
              blue: '#007AFF',
              blueHover: '#0062CC',
              border: '#E5E5EA',
              success: '#34C759',
              error: '#FF3B30',
              darkBg: '#000000',
              darkCard: '#1C1C1E',
              darkElevated: '#2C2C2E',
              darkBorder: '#38383A',
            },
          },
          boxShadow: {
            'apple-sm': '0 2px 10px rgba(0, 0, 0, 0.03), 0 1px 2px rgba(0, 0, 0, 0.04)',
            'apple-md': '0 8px 30px rgba(0, 0, 0, 0.06), 0 2px 8px rgba(0, 0, 0, 0.04)',
            'apple-lg': '0 20px 45px rgba(0, 0, 0, 0.12), 0 4px 14px rgba(0, 0, 0, 0.06)',
          },
        },
      },
    };
