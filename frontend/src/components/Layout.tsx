import { Link, NavLink, Outlet } from 'react-router-dom';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { SearchBar } from './SearchBar';

export function Layout() {
  // Navigation is non-critical: if categories fail to load the rest of the page still works.
  const categories = useAsync(api.categories, 'categories');

  return (
    <>
      <header className="site-header">
        <div className="container site-header__row">
          <Link to="/" className="brand">
            Catalogue
          </Link>
          <SearchBar />
        </div>
        <nav className="container nav" aria-label="Categories">
          {categories.status === 'success' &&
            categories.data.map((name) => (
              <NavLink key={name} to={`/categories/${encodeURIComponent(name)}`}>
                {name}
              </NavLink>
            ))}
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
