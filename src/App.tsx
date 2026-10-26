// Temporary starter screen for Phase 8.1.
// This is NOT the final Dashboard; it will be replaced in later phases.
import StarterScreen from './features/starter/StarterScreen'

// Root component of the application.
// main.tsx renders this component into the page.
// For now it only shows the temporary starter screen. Later, the layout,
// drawer navigation and page routing will start from here.
function App() {
  return <StarterScreen />
}

// Default export: any file that imports App gets this component
// (main.tsx uses import App from './App').
export default App