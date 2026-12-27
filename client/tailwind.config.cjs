module.exports = {
    darkMode: 'class',
    content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
    theme: {
        extend: {
            fontFamily: { sans: ['Manrope', 'Arial', 'sans-serif'] },
            colors: {
                college: {
                    ink: '#2d323e',
                    blue: '#244b91',
                    orange: '#df793b',
                    green: '#2a9462',
                    canvas: '#f4f4f2',
                    surface: '#ffffff',
                    border: '#e6e8eb',
                    muted: '#68717d',
                },
                night: {
                    canvas: '#171d26',
                    sidebar: '#202936',
                    surface: '#222c39',
                    raised: '#263342',
                    input: '#1b2531',
                    border: '#3b4552',
                    text: '#e9edf3',
                    muted: '#a6afbb',
                },
            },
        },
    },
    plugins: [],
};
