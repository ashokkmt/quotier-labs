import {
  Navigate,
  useParams,
  useNavigate,
  RouterProvider,
  createBrowserRouter,
} from 'react-router-dom'
import { ThemeProvider } from './hooks/use-theme'
import { AppLayout } from './layouts/AppLayout'
import { Dashboard } from './features/dashboard/Dashboard'
import { OnboardingWizard } from './features/onboarding/components/OnboardingWizard'
import { CustomerList } from './features/customers/CustomerList'
import { TemplateList } from './features/templates/TemplateList'
import { QuotationList } from './features/quotations/QuotationList'
import { SettingsPage } from './features/settings/SettingsPage'
import { CompanyProfile } from './features/company/CompanyProfile'
import { QuotationPage } from './features/quotations/NewQuotation'
import { TemplateBuilder } from './features/templates/TemplateBuilder'
import { FocusedWorkspaceLayout } from './layouts/FocusedWorkspaceLayout'

import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/500.css'
import '@fontsource/dm-sans/700.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/700.css'
import { Products } from './features/Products'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/jetbrains-mono/400.css'

const router = createBrowserRouter([
  {
    path: '/onboarding',
    element: <OnboardingWizard />,
  },
  {
    path: '/',
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: <Dashboard />,
      },
      {
        path: 'quotations',
        element: <QuotationList />,
      },
      { path: 'quotations/new', element: <QuotationPage /> },
      { path: 'quotations/:id', element: <QuotationPage /> },
      { path: 'quotations/:id/edit', element: <Navigate to=".." relative="path" replace /> },
      {
        path: 'templates',
        element: <TemplateList />,
      },
      {
        path: 'templates/:id/edit',
        element: <FocusedWorkspaceLayout />,
        children: [{ index: true, element: <TemplateBuilderWrapper /> }],
      },
      {
        path: 'products',
        element: <Products />,
      },
      { path: 'customers', element: <CustomerList /> },
      {
        path: 'company',
        element: <CompanyProfile />,
      },
      {
        path: 'settings',
        element: <SettingsPage />,
      },
    ],
  },
])

function TemplateBuilderWrapper() {
  const { id } = useParams()
  const navigate = useNavigate()
  return <TemplateBuilder key={id} templateId={id!} onBack={() => navigate('/templates')} />
}

function App() {
  return (
    <ThemeProvider defaultTheme="system" storageKey="quotierlabs-theme">
      <RouterProvider router={router} />
    </ThemeProvider>
  )
}

export default App
