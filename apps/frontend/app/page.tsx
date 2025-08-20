import ProductList from '../components/ProductList';

export default function HomePage(): JSX.Element {
  return (
    <div className="space-y-8">
      <section className="bg-blue-50 rounded-lg p-8">
        <h2 className="text-3xl font-bold mb-4">Welcome to Mini EC Store</h2>
        <p className="text-gray-700">
          This is a learning project for building a minimal e-commerce application
          with Next.js, Express, and comprehensive testing.
        </p>
      </section>

      <section>
        <h3 className="text-2xl font-semibold mb-4">All Products</h3>
        <ProductList />
      </section>
    </div>
  )
}