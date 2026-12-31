import React, { useState } from 'react';
import { useMutation } from '@apollo/client/react';
import {
  Tag,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Edit3,
  Check,
  X
} from 'lucide-react';
import { Modal } from '../../../components/common/Modal';
import { useNotification } from '../../../components/common/NotificationProvider';
import {
  CREATE_INVENTORY_CATEGORY,
  UPDATE_INVENTORY_CATEGORY,
  DELETE_INVENTORY_CATEGORY,
  CREATE_INVENTORY_SUBCATEGORY,
  UPDATE_INVENTORY_SUBCATEGORY,
  DELETE_INVENTORY_SUBCATEGORY
} from '../../../api/graphql';

export interface InventorySubcategoryItem {
  id: number;
  categoryId: number;
  name: string;
  productsCount: number;
}

export interface InventoryCategoryItem {
  id: number;
  code: string;
  name: string;
  isSystem: boolean;
  productsCount: number;
  subcategories: InventorySubcategoryItem[];
}

interface CategoryManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: InventoryCategoryItem[];
  onChanged: () => void;
}

/**
 * Gestor dedicado de Categorías y Subcategorías de Inventario (exclusivo Administrador).
 */
export const CategoryManagerModal: React.FC<CategoryManagerModalProps> = ({
  isOpen,
  onClose,
  categories,
  onChanged,
}) => {
  const { notify, confirm } = useNotification();
  const [newCatName, setNewCatName] = useState('');
  const [expandedCatId, setExpandedCatId] = useState<number | null>(null);
  const [newSubByCat, setNewSubByCat] = useState<Record<number, string>>({});

  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [editingSubId, setEditingSubId] = useState<number | null>(null);
  const [editingSubName, setEditingSubName] = useState('');

  const [createCategory, { loading: creatingCat }] = useMutation<any>(CREATE_INVENTORY_CATEGORY);
  const [updateCategory] = useMutation<any>(UPDATE_INVENTORY_CATEGORY);
  const [deleteCategory] = useMutation<any>(DELETE_INVENTORY_CATEGORY);
  const [createSubcategory, { loading: creatingSub }] = useMutation<any>(CREATE_INVENTORY_SUBCATEGORY);
  const [updateSubcategory] = useMutation<any>(UPDATE_INVENTORY_SUBCATEGORY);
  const [deleteSubcategory] = useMutation<any>(DELETE_INVENTORY_SUBCATEGORY);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCatName.trim();
    if (!clean) return;
    try {
      const res = await createCategory({ variables: { name: clean } });
      setNewCatName('');
      const createdId = res.data?.createInventoryCategory?.id;
      if (createdId) setExpandedCatId(createdId);
      notify(`Categoría "${clean}" creada.`, 'success');
      onChanged();
    } catch (err: any) {
      notify(err.message || 'No se pudo crear la categoría.', 'error');
    }
  };

  const handleRenameCategory = async (id: number) => {
    const clean = editingCatName.trim();
    if (!clean) return;
    try {
      await updateCategory({ variables: { id, name: clean } });
      setEditingCatId(null);
      notify('Categoría actualizada.', 'success');
      onChanged();
    } catch (err: any) {
      notify(err.message || 'No se pudo renombrar la categoría.', 'error');
    }
  };

  const handleDeleteCategory = async (cat: InventoryCategoryItem) => {
    const ok = await confirm({
      title: 'Eliminar categoría',
      message: `¿Eliminar la categoría "${cat.name}" y todas sus subcategorías?`,
      confirmLabel: 'Sí, eliminar',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await deleteCategory({ variables: { id: cat.id } });
      notify(`Categoría "${cat.name}" eliminada.`, 'info');
      onChanged();
    } catch (err: any) {
      notify(err.message || 'No se pudo eliminar la categoría.', 'error');
    }
  };

  const handleCreateSub = async (categoryId: number) => {
    const clean = (newSubByCat[categoryId] || '').trim();
    if (!clean) return;
    try {
      await createSubcategory({ variables: { categoryId, name: clean } });
      setNewSubByCat((prev) => ({ ...prev, [categoryId]: '' }));
      notify(`Subcategoría "${clean}" agregada.`, 'success');
      onChanged();
    } catch (err: any) {
      notify(err.message || 'No se pudo crear la subcategoría.', 'error');
    }
  };

  const handleRenameSub = async (id: number) => {
    const clean = editingSubName.trim();
    if (!clean) return;
    try {
      await updateSubcategory({ variables: { id, name: clean } });
      setEditingSubId(null);
      notify('Subcategoría actualizada.', 'success');
      onChanged();
    } catch (err: any) {
      notify(err.message || 'No se pudo renombrar la subcategoría.', 'error');
    }
  };

  const handleDeleteSub = async (sub: InventorySubcategoryItem) => {
    const ok = await confirm({
      title: 'Eliminar subcategoría',
      message:
        sub.productsCount > 0
          ? `La subcategoría "${sub.name}" tiene ${sub.productsCount} producto(s). Si la eliminas, esos productos quedarán sin subcategoría (no se borran). ¿Continuar?`
          : `¿Eliminar la subcategoría "${sub.name}"?`,
      confirmLabel: 'Eliminar',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await deleteSubcategory({ variables: { id: sub.id } });
      notify(`Subcategoría "${sub.name}" eliminada.`, 'info');
      onChanged();
    } catch (err: any) {
      notify(err.message || 'No se pudo eliminar la subcategoría.', 'error');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Categorías y Subcategorías de Inventario"
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4 text-xs">
        <p className="text-[#94A3B8]">
          Crea categorías principales (ej. <strong className="text-white">Accesorio</strong>, <strong className="text-white">Repuesto</strong>) y organiza sus subcategorías (ej. <strong className="text-[#00E5FF]">Cargador</strong>, <strong className="text-[#00E5FF]">Vidrio Templado</strong>, <strong className="text-[#00E5FF]">Pantalla</strong>).
        </p>

        {/* Crear nueva categoría */}
        <form onSubmit={handleCreateCategory} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="Nueva categoría principal (ej. Audio, Smartwatch, Equipos)..."
            className="flex-1 px-3.5 py-2 bg-[#080B11] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] outline-none"
          />
          <button
            type="submit"
            disabled={creatingCat || !newCatName.trim()}
            className="px-4 py-2 rounded-xl bg-[#00E5FF] hover:brightness-110 text-[#080B11] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Plus size={14} /> Agregar Categoría
          </button>
        </form>

        {/* Lista de categorías con acordeón de subcategorías */}
        <div className="space-y-2.5 max-h-[55dvh] overflow-y-auto pr-1">
          {categories.map((cat) => {
            const isExpanded = expandedCatId === cat.id;
            return (
              <div
                key={cat.id}
                className="rounded-2xl bg-[#080B11] border border-[#1E293B] overflow-hidden"
              >
                <div className="px-3.5 py-3 flex items-center justify-between gap-2 bg-[#131926]/60">
                  <button
                    type="button"
                    onClick={() => setExpandedCatId(isExpanded ? null : cat.id)}
                    className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
                  >
                    {isExpanded ? (
                      <ChevronDown size={15} className="text-[#00E5FF] shrink-0" />
                    ) : (
                      <ChevronRight size={15} className="text-[#64748B] shrink-0" />
                    )}
                    <FolderOpen size={15} className="text-[#00E5FF] shrink-0" />
                    {editingCatId === cat.id ? (
                      <div className="flex items-center gap-1.5 flex-1" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={editingCatName}
                          onChange={(e) => setEditingCatName(e.target.value)}
                          className="flex-1 px-2 py-1 bg-[#080B11] border border-[#00E5FF] rounded-lg text-white text-xs outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameCategory(cat.id)}
                          className="p-1 rounded-lg bg-emerald-500/20 text-emerald-300 cursor-pointer"
                        >
                          <Check size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatId(null)}
                          className="p-1 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <span className="font-extrabold text-white truncate">{cat.name}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#080B11] border border-[#1E293B] text-[#94A3B8]">
                          {cat.subcategories.length} subcat. · {cat.productsCount} prod.
                        </span>
                      </div>
                    )}
                  </button>

                  {editingCatId !== cat.id && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setEditingCatName(cat.name);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#00E5FF] hover:bg-[#080B11] cursor-pointer"
                        title="Renombrar categoría"
                      >
                        <Edit3 size={13} />
                      </button>
                      {!cat.isSystem && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                          title="Eliminar categoría"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isExpanded && (
                  <div className="p-3.5 space-y-3 border-t border-[#1E293B]">
                    {/* Subcategorías existentes */}
                    {cat.subcategories.length === 0 ? (
                      <p className="text-[11px] text-[#64748B] italic">
                        Sin subcategorías aún. Agrega una abajo (ej. Cargador, Cable, Pantalla...).
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {cat.subcategories.map((sub) => (
                          <div
                            key={sub.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#131926] border border-[#1E293B] text-slate-200"
                          >
                            <Tag size={11} className="text-[#00E5FF]" />
                            {editingSubId === sub.id ? (
                              <>
                                <input
                                  type="text"
                                  value={editingSubName}
                                  onChange={(e) => setEditingSubName(e.target.value)}
                                  className="w-28 px-1.5 py-0.5 bg-[#080B11] border border-[#00E5FF] rounded text-white text-[11px] outline-none"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRenameSub(sub.id)}
                                  className="text-emerald-400 cursor-pointer"
                                >
                                  <Check size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSubId(null)}
                                  className="text-slate-400 cursor-pointer"
                                >
                                  <X size={12} />
                                </button>
                              </>
                            ) : (
                              <>
                                <span className="font-semibold text-[11px]">{sub.name}</span>
                                {sub.productsCount > 0 && (
                                  <span className="text-[10px] font-mono text-[#64748B]">({sub.productsCount})</span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSubId(sub.id);
                                    setEditingSubName(sub.name);
                                  }}
                                  className="text-slate-500 hover:text-[#00E5FF] cursor-pointer ml-0.5"
                                  title="Renombrar"
                                >
                                  <Edit3 size={11} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSub(sub)}
                                  className="text-slate-500 hover:text-rose-400 cursor-pointer"
                                  title="Eliminar"
                                >
                                  <Trash2 size={11} />
                                </button>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Agregar subcategoría a esta categoría */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newSubByCat[cat.id] || ''}
                        onChange={(e) =>
                          setNewSubByCat((prev) => ({ ...prev, [cat.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCreateSub(cat.id);
                          }
                        }}
                        placeholder={`Nueva subcategoría dentro de ${cat.name}...`}
                        className="flex-1 px-3 py-1.5 bg-[#0D121F] border border-[#1E293B] focus:border-[#00E5FF] rounded-xl text-white placeholder-[#64748B] text-[11px] outline-none"
                      />
                      <button
                        type="button"
                        disabled={creatingSub || !(newSubByCat[cat.id] || '').trim()}
                        onClick={() => handleCreateSub(cat.id)}
                        className="px-3 py-1.5 rounded-xl bg-[#00E5FF]/15 hover:bg-[#00E5FF]/25 border border-[#00E5FF]/35 text-[#00E5FF] font-bold text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Plus size={12} /> Añadir
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
};
