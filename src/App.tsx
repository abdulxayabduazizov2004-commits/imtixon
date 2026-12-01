import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { PublicLayout } from "./components/PublicLayout";
import { ScrollManager } from "./components/ScrollManager";
import { Loading } from "./components/ui";
import Home from "./pages/Home";

const Services = lazy(() => import("./pages/Services"));
const ServiceDetail = lazy(() => import("./pages/ServiceDetail"));
const Team = lazy(() => import("./pages/Team"));
const Booking = lazy(() => import("./pages/Booking"));
const Status = lazy(() => import("./pages/Status"));
const Contact = lazy(() => import("./pages/Contact"));
const Privacy = lazy(() => import("./pages/Privacy"));
const NotFound = lazy(() => import("./pages/NotFound"));

const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const Login = lazy(() => import("./pages/admin/Login"));
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const Consultations = lazy(() => import("./pages/admin/Consultations"));
const Messages = lazy(() => import("./pages/admin/Messages"));
const ServicesAdmin = lazy(() => import("./pages/admin/ServicesAdmin"));
const LawyersAdmin = lazy(() => import("./pages/admin/LawyersAdmin"));

export default function App() {
  return (
    <>
      <ScrollManager />
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<Home />} />
            <Route path="xizmatlar" element={<Services />} />
            <Route path="xizmatlar/:slug" element={<ServiceDetail />} />
            <Route path="jamoa" element={<Team />} />
            <Route path="maslahat" element={<Booking />} />
            <Route path="ariza-holati" element={<Status />} />
            <Route path="aloqa" element={<Contact />} />
            <Route path="maxfiylik" element={<Privacy />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="admin/login" element={<Login />} />
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="arizalar" element={<Consultations />} />
            <Route path="xabarlar" element={<Messages />} />
            <Route path="xizmatlar" element={<ServicesAdmin />} />
            <Route path="yuristlar" element={<LawyersAdmin />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
