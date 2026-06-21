/**
 * F&B ERP System — Recipes & BOM Page
 */

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import type { Product, Recipe } from '../../types';
import './RecipesPage.css';

interface RecipeItemDraft {
  ingredient_id: string;
  quantity: number;
}

export default function RecipesPage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [finishedGoods, setFinishedGoods] = useState<Product[]>([]);
  const [rawMaterials, setRawMaterials] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [form, setForm] = useState({
    product_id: '',
    notes: '',
    items: [{ ingredient_id: '', quantity: 1 }],
  });

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [recipeRes, finishedRes, rawRes] = await Promise.all([
        apiClient.get('/recipes', { params: { page_size: 100, _t: Date.now() } }),
        apiClient.get('/inventory/products', { params: { page_size: 100, type: 'FINISHED_GOOD' } }),
        apiClient.get('/inventory/products', { params: { page_size: 100, type: 'RAW_MATERIAL' } }),
      ]);
      setRecipes(recipeRes.data.recipes ?? []);
      setFinishedGoods(finishedRes.data.products ?? []);
      setRawMaterials(rawRes.data.products ?? []);
    } catch {
      toast.error('Failed to load recipes');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const updateItem = (index: number, field: keyof RecipeItemDraft, value: string) => {
    setForm((prev) => {
      const items = prev.items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: field === 'ingredient_id' ? value : Number(value),
            }
          : item
      );
      return { ...prev, items };
    });
  };

  const addItem = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { ingredient_id: '', quantity: 1 }],
    }));
  };

  const removeItem = (index: number) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const createRecipe = async () => {
    if (!form.product_id) {
      toast.error('Select a menu item');
      return;
    }
    if (form.items.some((item) => !item.ingredient_id)) {
      toast.error('Select all ingredients');
      return;
    }

    try {
      await apiClient.post(`/recipes?_t=${Date.now()}`, form);
      toast.success('Recipe created');
      setForm({ product_id: '', notes: '', items: [{ ingredient_id: '', quantity: 1 }] });
      fetchData();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to create recipe');
    }
  };

  const submitForApproval = async (productId: string) => {
    try {
      await apiClient.post(`/inventory/products/${productId}/submit-approval`);
      toast.success('Menu submitted for approval');
      fetchData();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to submit for approval');
    }
  };

  const handleDeleteRecipe = async (recipeId: string) => {
    if (!window.confirm('Are you sure you want to delete this recipe?')) return;
    try {
      await apiClient.delete(`/recipes/${recipeId}`);
      toast.success('Recipe deleted successfully');
      fetchData();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to delete recipe');
    }
  };

  const productById = (productId: string) =>
    finishedGoods.find((product) => product.id === productId);

  return (
    <div className="recipes-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Recipes & BOM</h1>
          <p className="page-subtitle">Define ingredients and calculate COGS automatically.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="panel-empty">Loading recipes...</div>
      ) : (
        <div className="recipes-grid">
          <section className="recipes-panel">
            <h2>Create Recipe</h2>
            <div className="form-grid">
              <select
                className="recipe-input"
                value={form.product_id}
                onChange={(event) => setForm((prev) => ({ ...prev, product_id: event.target.value }))}
              >
                <option value="">Select menu item</option>
                {finishedGoods.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>

              <textarea
                className="recipe-input"
                placeholder="Notes"
                value={form.notes}
                onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
              />

              {form.items.map((item, index) => (
                <div key={`recipe-item-${index}`} className="recipe-item-row">
                  <select
                    className="recipe-input"
                    value={item.ingredient_id}
                    onChange={(event) => updateItem(index, 'ingredient_id', event.target.value)}
                  >
                    <option value="">Select ingredient</option>
                    {rawMaterials.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                  <input
                    className="recipe-input"
                    type="number"
                    min={0.01}
                    step="0.01"
                    value={item.quantity}
                    onChange={(event) => updateItem(index, 'quantity', event.target.value)}
                  />
                  <button className="btn-ghost" onClick={() => removeItem(index)}>
                    Remove
                  </button>
                </div>
              ))}

              <div className="recipe-actions">
                <button className="btn-secondary" onClick={addItem}>
                  Add Ingredient
                </button>
                <button className="btn-primary" onClick={createRecipe}>
                  Save Recipe
                </button>
              </div>
            </div>
          </section>

          <section className="recipes-panel">
            <h2>Recipes</h2>
            {recipes.length === 0 ? (
              <div className="panel-empty">No recipes created yet.</div>
            ) : (
              <div className="recipe-list">
                {recipes.map((recipe) => {
                  const product = productById(recipe.product_id);
                  return (
                    <div key={recipe.id} className="recipe-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                          <h3>{recipe.product_name || 'Menu Item'}</h3>
                          <p className="muted">{recipe.items.length} ingredients</p>
                          {product?.menu_status && (
                            <span className={`status-pill status-${product.menu_status.toLowerCase()}`}>
                              {product.menu_status.replace('_', ' ')}
                            </span>
                          )}
                        </div>
                        <button className="btn-icon text-danger" onClick={() => handleDeleteRecipe(recipe.id)} title="Delete Recipe" style={{background: 'none', border: 'none', cursor: 'pointer', padding: '4px'}}>
                          🗑️
                        </button>
                      </div>
                      <div className="recipe-cost">
                        <span>COGS</span>
                        <strong>Rp {recipe.total_cogs.toLocaleString()}</strong>
                        {product?.menu_status === 'DRAFT' && (
                          <button
                            className="btn-secondary"
                            onClick={() => submitForApproval(recipe.product_id)}
                          >
                            Submit for Approval
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
