"use client";

import React, { useState } from "react";
import { FileText, Plus, Megaphone, CheckCircle2, Trash2, Edit2, Search, ChevronDown, Users, X } from "lucide-react";

export default function ContentTab({ onNotify }) {
  const [announcements, setAnnouncements] = useState([
    {
      id: "ANN-01",
      title: "Cauvery Delta Samba Harvest Arrivals Live on Ulavan Santhai",
      audience: "All Marketplace Members",
      date: "Nov 2026",
      status: "Active",
    },
    {
      id: "ANN-02",
      title: "Government NPOP Certification Support Available at Thanjavur Desk",
      audience: "Cultivators Only",
      date: "Nov 2026",
      status: "Active",
    },
  ]);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formError, setFormError] = useState("");

  const filteredAnnouncements = announcements.filter((item) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      item.title?.toLowerCase().includes(q) ||
      item.audience?.toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === "All" ||
      item.status?.toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  });

  const activeCount = announcements.filter((a) => a.status === "Active").length;
  const pausedCount = announcements.length - activeCount;

  const openCreateModal = () => {
    setFormError("");
    setEditingItem({
      id: null,
      title: "",
      audience: "All Marketplace Members",
      date: new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" }),
      status: "Active",
    });
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setFormError("");
    setEditingItem({ ...item });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!editingItem?.title?.trim()) {
      setFormError("Announcement title cannot be empty.");
      return;
    }

    if (editingItem.id) {
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === editingItem.id ? { ...editingItem, title: editingItem.title.trim() } : a))
      );
      if (onNotify) onNotify(`Updated announcement "${editingItem.title.trim()}".`);
    } else {
      const nextItem = {
        ...editingItem,
        id: `ANN-${String(announcements.length + 1).padStart(2, "0")}`,
        title: editingItem.title.trim(),
      };
      setAnnouncements((prev) => [nextItem, ...prev]);
      if (onNotify) onNotify(`Published announcement "${nextItem.title}".`);
    }
    setModalOpen(false);
    setEditingItem(null);
  };

  const handleToggleStatus = (item) => {
    const nextStatus = item.status === "Active" ? "Paused" : "Active";
    setAnnouncements((prev) =>
      prev.map((a) => (a.id === item.id ? { ...a, status: nextStatus } : a))
    );
    if (onNotify) onNotify(`Announcement "${item.title}" marked as ${nextStatus}.`);
  };

  const handleDelete = (item) => {
    setAnnouncements((prev) => prev.filter((a) => a.id !== item.id));
    if (onNotify) onNotify(`Removed announcement "${item.title}".`);
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-medium text-gray-500">Total Announcements</div>
            <div className="text-xl font-extrabold text-gray-900 leading-tight">{announcements.length}</div>
            <div className="text-[11px] text-gray-400">Direct marketplace broadcasts</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-medium text-gray-500">Active Broadcasts</div>
            <div className="text-xl font-extrabold text-gray-900 leading-tight">{activeCount}</div>
            <div className="text-[11px] text-[#1D7A47] font-medium">Visible to members</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#F5F5F0] border border-[#E6E6DE] text-[#6B7262] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-medium text-gray-500">Paused / Draft</div>
            <div className="text-xl font-extrabold text-gray-900 leading-tight">{pausedCount}</div>
            <div className="text-[11px] text-gray-400">Hidden from live feed</div>
          </div>
        </div>
      </div>

      {/* Main Content Directory Card */}
      <div className="w-full bg-white rounded-2xl border border-gray-200/80 shadow-2xs overflow-hidden">
        {/* Card Header */}
        <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-extrabold text-gray-900 flex items-center gap-2 flex-wrap">
              <span>Marketplace Content &amp; Announcements</span>
              <span className="text-xs font-bold text-[#1D7A47] bg-[#EBF4EC] px-2.5 py-0.5 rounded-full border border-[#D5E6D7]">
                {filteredAnnouncements.length} {filteredAnnouncements.length === 1 ? "Broadcast" : "Broadcasts"}
              </span>
            </h3>
            <p className="text-xs text-gray-500">
              Publish seasonal harvest alerts, regional mandi notices, and government quality updates
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="px-3.5 py-2 rounded-xl bg-[#2B8A56] hover:bg-[#237347] text-white text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Announcement</span>
          </button>
        </div>

        {/* Search & Status Filter Bar */}
        <div className="p-3.5 sm:px-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:flex-1 min-w-0">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
            <input
              type="text"
              aria-label="Search announcements by title or target audience"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="peer w-full pl-9 pr-4 py-2 text-xs bg-gray-50/70 border border-gray-200 text-gray-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35]"
            />
            {!searchTerm && (
              <div aria-hidden="true" className="pointer-events-none peer-focus:hidden absolute inset-y-0 left-9 right-3 flex items-center overflow-hidden">
                <div className="admin-marquee-track whitespace-nowrap text-xs text-gray-400">
                  <span>Search announcements by title or target audience... &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
                  <span>Search announcements by title or target audience... &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
                </div>
              </div>
            )}
          </div>

          <div className="relative inline-flex items-center shrink-0">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="appearance-none pl-3.5 pr-8 py-2 text-xs font-semibold bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 cursor-pointer text-gray-700 hover:bg-gray-50"
            >
              <option value="All">All Statuses ({announcements.length})</option>
              <option value="Active">Active ({activeCount})</option>
              <option value="Paused">Paused ({pausedCount})</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2.5 pointer-events-none" />
          </div>
        </div>

        {/* Announcements Table */}
        {filteredAnnouncements.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Megaphone className="w-9 h-9 text-gray-300 mx-auto" />
            <p className="text-sm font-bold text-gray-700">No Announcements Found</p>
            <p className="text-xs text-gray-400">Try adjusting your search or create a new announcement.</p>
          </div>
        ) : (
          <div className="w-full">
            <table className="w-full table-fixed text-left border-collapse">
              <thead>
                <tr className="bg-[#EEF0EA] border-b border-gray-200/90 text-gray-600 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 pl-5 pr-2 w-[44%]">Announcement</th>
                  <th className="py-3.5 px-2 w-[20%]">Target Audience</th>
                  <th className="py-3.5 px-2 w-[12%]">Published</th>
                  <th className="py-3.5 px-2 w-[10%]">Status</th>
                  <th className="py-3.5 pl-2 pr-5 text-right w-[14%]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredAnnouncements.map((item) => {
                  const isActive = item.status === "Active";
                  return (
                    <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                      <td className="py-4 pl-5 pr-2 align-middle">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center shrink-0">
                            <Megaphone className="w-4 h-4" />
                          </div>
                          <span className="text-xs sm:text-[13px] font-bold text-gray-900 truncate" title={item.title}>
                            {item.title}
                          </span>
                        </div>
                      </td>

                      <td className="py-4 px-2 align-middle">
                        <span className="inline-block max-w-full truncate px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#F5F6F2] text-[#4E5A36] border border-[#E5E6DC]">
                          {item.audience}
                        </span>
                      </td>

                      <td className="py-4 px-2 align-middle">
                        <span className="text-xs text-gray-600 whitespace-nowrap">{item.date}</span>
                      </td>

                      <td className="py-4 px-2 align-middle">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(item)}
                          title="Click to toggle status"
                          className={`inline-flex items-center justify-center px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-opacity hover:opacity-85 ${
                            isActive
                              ? "bg-[#E2F5EA] text-[#1D7A47] border border-[#CBEAD7]"
                              : "bg-gray-100 text-gray-500 border border-gray-200"
                          }`}
                        >
                          {item.status}
                        </button>
                      </td>

                      <td className="py-4 pl-2 pr-5 text-right align-middle">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            title="Edit Announcement"
                            onClick={() => openEditModal(item)}
                            className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-gray-900 hover:bg-gray-50 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            title="Delete Announcement"
                            onClick={() => handleDelete(item)}
                            className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-gray-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="py-3.5 px-5 bg-white border-t border-gray-100 text-xs text-gray-500 flex items-center justify-between flex-wrap gap-2">
          <span>Click a status badge to toggle visibility across marketplace portals.</span>
          <span className="font-bold text-[#1D7A47]">{filteredAnnouncements.length} Announcements Shown</span>
        </div>
      </div>

      {/* Create / Edit Announcement Modal */}
      {modalOpen && editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-md w-full overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E8F5ED] border border-[#D1EAD9] text-[#1D7A47] flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-gray-900">
                    {editingItem.id ? "Edit Announcement" : "New Announcement"}
                  </h4>
                  <p className="text-[11px] text-gray-500">Broadcast notice to marketplace members</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              {formError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                  Announcement Title
                </label>
                <textarea
                  rows={2}
                  value={editingItem.title}
                  onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                  placeholder="Enter marketplace notice or alert..."
                  className="w-full px-3 py-2 text-xs bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35] resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                    Target Audience
                  </label>
                  <select
                    value={editingItem.audience}
                    onChange={(e) => setEditingItem({ ...editingItem, audience: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-semibold bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35] cursor-pointer"
                  >
                    <option value="All Marketplace Members">All Marketplace Members</option>
                    <option value="Cultivators Only">Cultivators Only</option>
                    <option value="Buyers Only">Buyers Only</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                    Status
                  </label>
                  <select
                    value={editingItem.status}
                    onChange={(e) => setEditingItem({ ...editingItem, status: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-semibold bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#174B35]/15 focus:border-[#174B35] cursor-pointer"
                  >
                    <option value="Active">Active</option>
                    <option value="Paused">Paused</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2B8A56] hover:bg-[#237347] text-white text-xs font-semibold cursor-pointer shadow-2xs"
                >
                  {editingItem.id ? "Save Changes" : "Publish"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
