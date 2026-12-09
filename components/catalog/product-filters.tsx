"use client";

import React from "react";
import { FilterState, ProductCategory, ClothingSize } from "@/types/store";

interface ProductFiltersProps {
  filters: FilterState;
  categories?: string[];
  onFilterChange: (newFilters: FilterState) => void;
  onReset: () => void;
}

const DEFAULT_CATEGORIES: string[] = ["All", "T-Shirts", "Oversized T-shirts", "Hoodies"];
const SIZES: ClothingSize[] = ["XS", "S", "M", "L", "XL", "XXL"];

export function ProductFilters({ filters, categories, onFilterChange, onReset }: ProductFiltersProps) {
  const categoryOptions = Array.from(
    new Set(["All", ...(categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES)])
  );

  const handleCategoryClick = (cat: string) => {
    onFilterChange({ ...filters, category: cat as ProductCategory });
  };

  const handleSizeToggle = (size: ClothingSize) => {
    const exists = filters.selectedSizes.includes(size);
    const updated = exists
      ? filters.selectedSizes.filter((s) => s !== size)
      : [...filters.selectedSizes, size];
    onFilterChange({ ...filters, selectedSizes: updated });
  };

  return (
    <div className="bg-[#232F38]/80 border border-[#374957] rounded-2xl p-5 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-[#374957]">
        <h3 className="text-sm font-bold text-[#CFC27E] uppercase tracking-wider flex items-center gap-2">
          <svg className="w-4 h-4 text-[#CFC27E]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
          Filters
        </h3>
        <button
          onClick={onReset}
          className="text-xs text-neutral-300 hover:text-[#CFC27E] transition font-medium cursor-pointer"
        >
          Reset All
        </button>
      </div>

      {/* Category Filter */}
      <div>
        <label className="text-xs font-bold uppercase tracking-wider text-white block mb-3">
          Category
        </label>
        <div className="flex flex-wrap gap-2">
          {categoryOptions.map((cat) => (
            <button
              key={cat}
              onClick={() => handleCategoryClick(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                filters.category === cat
                  ? "bg-[#CFC27E] text-black font-bold shadow"
                  : "bg-[#1B242B] text-neutral-300 hover:text-white border border-[#374957]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range Filter */}
      <div>
        <div className="flex justify-between items-center mb-2">
          <label className="text-xs font-bold uppercase tracking-wider text-white">
            Price Range
          </label>
          <span className="text-xs text-[#CFC27E] font-bold">
            ₹{filters.minPrice} - ₹{filters.maxPrice}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={5000}
          step={50}
          value={filters.maxPrice}
          onChange={(e) => onFilterChange({ ...filters, maxPrice: Number(e.target.value) })}
          className="w-full accent-[#CFC27E] cursor-pointer"
        />
      </div>

      {/* Size Filter */}
      <div>
        <label className="text-xs font-bold uppercase tracking-wider text-white block mb-3">
          Sizes
        </label>
        <div className="grid grid-cols-3 gap-2">
          {SIZES.map((size) => {
            const isSelected = filters.selectedSizes.includes(size);
            return (
              <button
                key={size}
                onClick={() => handleSizeToggle(size)}
                className={`py-1.5 text-xs font-bold rounded-lg border transition cursor-pointer ${
                  isSelected
                    ? "bg-[#CFC27E] text-black border-[#CFC27E]"
                    : "bg-[#1B242B] text-neutral-300 border-[#374957] hover:border-[#CFC27E]/50"
                }`}
              >
                {size}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}