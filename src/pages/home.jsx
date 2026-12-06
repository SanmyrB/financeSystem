import { Outlet } from "react-router-dom";
import Aside from "../components/sideBar";

const HomePage = ({ session }) => {
  return (
    <div className="flex min-h-screen">
      <Aside session={session} />
      <main className="flex-1 overflow-y-auto bg-nevoa">
        <Outlet />
      </main>
    </div>
  );
};

export default HomePage;
