import { format } from "date-fns";
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { uploadPrivateFile } from "@/lib/privateFiles";
import PrivateImage from "@/components/PrivateImage";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Settings,
  Factory,
  Loader2,
  Copy,
  ChevronRight,
  Building2,
  Droplet,
  ClipboardCheck,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useViewMode } from "@/components/ViewModeContext";
import "@/components/admin/demipAdmin.css";
import MotohoursSettings from "@/components/admin/MotohoursSettings";
import UnbalanceSettings from "@/components/admin/UnbalanceSettings";
import BearingDefectSettings from "@/components/admin/BearingDefectSettings";
import RpmRangeSettings from "@/components/admin/RpmRangeSettings";
import IdleSourceSelect from "@/components/admin/IdleSourceSelect";
import SensorOrientationSettings from "@/components/admin/SensorOrientationSettings";
import "@/components/admin/demipAdminStructure.css";

export default function AdminMachines() {
  const { viewMode } = useViewMode();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const lineId = urlParams.get("line");

  const [editingMachine, setEditingMachine] = useState(null);
  const [showMachineDialog, setShowMachineDialog] = useState(false);
  const [deleteMachineId, setDeleteMachineId] = useState(null);
  const [copyingMachine, setCopyingMachine] = useState(null);
  const [showCopyDialog, setShowCopyDialog] = useState(false);
  const [copyName, setCopyName] = useState("");
  const [user, setUser] = useState(null);
  const [maintenanceFilter, setMaintenanceFilter] = useState("all");
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    inventory_number: "",
    location: "",
    machine_type: null,
    photo_url: "",
    parent_id: null,
    monitor_vibration: false,
    monitor_thermo: false,
    monitor_tribo: false
  });

  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    const currentUser = await base44.auth.me();
    setUser(currentUser);
  };

  // Helper funkce pro vytvoření audit logu
  const createAuditLog = async (entityType, entityId, description) => {
    if (!user) {
      console.warn("Audit log cannot be created: user not loaded.");
      return;
    }
    try {
      await base44.entities.AuditLog.create({
        entity_type: entityType,
        entity_id: entityId,
        changed_by: user.email,
        change_description: description,
        user_type: user.user_type,
        company_id: user.company_id || null,
      });
    } catch (error) {
      console.error("Error creating audit log:", error);
    }
  };

  const { data: line } = useQuery({
    queryKey: ["line", lineId],
    queryFn: async () => {
      const lines = await base44.entities.Line.list();
      return lines.find((l) => l.id === lineId);
    },
    enabled: !!lineId,
  });

  const { data: company } = useQuery({
    queryKey: ["company", line?.company_id],
    queryFn: async () => {
      if (!line?.company_id) return null;
      const companies = await base44.entities.Company.list();
      return companies.find((c) => c.id === line.company_id);
    },
    enabled: !!line?.company_id,
  });

  const { data: machines = [], isLoading } = useQuery({
    queryKey: ["machines", lineId],
    queryFn: () =>
      base44.entities.Machine.filter({ line_id: lineId }, "order_index", 1000),
    enabled: !!lineId,
  });

  const { data: controlPoints = [] } = useQuery({
  queryKey: ["controlPoints"],
  queryFn: () => base44.entities.ControlPoint.list(null, 1000),
  });

  const { data: vibrationSchemas = [] } = useQuery({
  queryKey: ["vibrationSchemas"],
  queryFn: () => base44.entities.VibrationSchema.list(),
  });

  const createMachineMutation = useMutation({
    mutationFn: (data) => base44.entities.Machine.create(data),
    onSuccess: async (newMachine) => {
      await createAuditLog(
        "Machine",
        newMachine.id,
        `Vytvořil nový stroj "${newMachine.name}"`
      );
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      queryClient.invalidateQueries({ queryKey: ["auditLogs"] });
      setShowMachineDialog(false);
      setFormData({ name: "", description: "", inventory_number: "", location: "", machine_type: null });
    },
  });

  const updateMachineMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Machine.update(id, data),
    onSuccess: async (updatedMachine, variables) => {
      const oldMachine = machines.find(m => m.id === variables.id);
      const mhKeys = ["motohours_enabled", "motohours_from", "motohours_threshold_mm_s", "motohours_source", "motohours_threshold_g"];
      if (updatedMachine.motohours_enabled && mhKeys.some(k => oldMachine?.[k] !== updatedMachine[k])) {
        base44.functions.invoke("updateMotohours", { machine_id: updatedMachine.id, recompute: true })
          .then(() => queryClient.invalidateQueries({ queryKey: ["machines"] }));
      }
      const changes = [];
      if (oldMachine && oldMachine.name !== updatedMachine.name) changes.push(`název na "${updatedMachine.name}"`);
      if (oldMachine && oldMachine.inventory_number !== updatedMachine.inventory_number) changes.push(`inventární číslo na "${updatedMachine.inventory_number || "null"}"`);
      if (oldMachine && oldMachine.location !== updatedMachine.location) changes.push(`umístění na "${updatedMachine.location || "null"}"`);
      if (oldMachine && oldMachine.machine_type !== updatedMachine.machine_type) changes.push(`typ stroje na "${updatedMachine.machine_type || "null"}"`);
      if (oldMachine && oldMachine.description !== updatedMachine.description) changes.push(`popis`);
      
      await createAuditLog(
        "Machine",
        updatedMachine.id,
        `Aktualizoval stroj "${updatedMachine.name}"${changes.length > 0 ? `: změnil ${changes.join(", ")}` : ""}`
      );
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      queryClient.invalidateQueries({ queryKey: ["auditLogs"] });
      setShowMachineDialog(false);
      setEditingMachine(null);
      setFormData({ name: "", description: "", inventory_number: "", location: "", machine_type: null });
    },
  });

  const deleteMachineMutation = useMutation({
    mutationFn: (id) => base44.functions.invoke("deleteStructure", { type: "machine", id }),
    onSuccess: async (_, deletedId) => {
      const deletedMachine = machines.find(m => m.id === deletedId);
      await createAuditLog(
        "Machine",
        deletedId,
        `Smazal stroj "${deletedMachine?.name || "Neznámý stroj"}"`
      );
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      queryClient.invalidateQueries({ queryKey: ["auditLogs"] });
      setDeleteMachineId(null);
    },
    onError: (error) => {
        alert("Chyba při mazání stroje: " + error.message);
    }
  });

  const moveMachineMutation = useMutation({
    mutationFn: ({ id, newIndex }) => base44.entities.Machine.update(id, { order_index: newIndex }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["machines"] });
    },
  });

  const handleMoveUp = async (index, filteredMachines) => {
    if (index === 0) return;
    
    const newMachines = [...filteredMachines];
    [newMachines[index - 1], newMachines[index]] = [newMachines[index], newMachines[index - 1]];
    
    const updates = [];
    newMachines.forEach((machine, idx) => {
        if (machine.order_index !== idx) {
            updates.push(moveMachineMutation.mutateAsync({ id: machine.id, newIndex: idx }));
        }
    });
    
    await Promise.all(updates);
  };

  const handleMoveDown = async (index, filteredMachines) => {
    if (index === filteredMachines.length - 1) return;

    const newMachines = [...filteredMachines];
    [newMachines[index], newMachines[index + 1]] = [newMachines[index + 1], newMachines[index]];

    const updates = [];
    newMachines.forEach((machine, idx) => {
        if (machine.order_index !== idx) {
            updates.push(moveMachineMutation.mutateAsync({ id: machine.id, newIndex: idx }));
        }
    });

    await Promise.all(updates);
  };

  const handleOpenDialog = (machine = null) => {
    if (machine) {
      setEditingMachine(machine);
      setFormData({
        name: machine.name,
        description: machine.description || "",
        inventory_number: machine.inventory_number || "",
        location: machine.location || "",
        machine_type: machine.machine_type || null,
        vibration_source: machine.vibration_source || "aissens",
        vibration_schema_id: machine.vibration_schema_id || null,
        alarm_delay_count: machine.alarm_delay_count || 1,
        idle_threshold_percent: machine.idle_threshold_percent ?? 10,
        idle_source: machine.idle_source || "velocity",
        motohours_enabled: machine.motohours_enabled || false,
        motohours_initial: machine.motohours_initial ?? 0,
        motohours_from: machine.motohours_from ? format(new Date(machine.motohours_from), "yyyy-MM-dd'T'HH:mm") : "",
        motohours_threshold_mm_s: machine.motohours_threshold_mm_s ?? 0.3,
        motohours_source: machine.motohours_source || "velocity",
        motohours_threshold_g: machine.motohours_threshold_g ?? 0.1,
        unbalance_enabled: machine.unbalance_enabled || false,
        unbalance_threshold_mm_s: machine.unbalance_threshold_mm_s ?? 2.8,
        unbalance_trend_alarm_days: machine.unbalance_trend_alarm_days ?? 3,
        bearing_defect_enabled: machine.bearing_defect_enabled || false,
        bearing_defect_band_percent: machine.bearing_defect_band_percent ?? 5,
        bearing_defect_harmonics: machine.bearing_defect_harmonics ?? 5,
        rpm_min: machine.rpm_min ?? "",
        rpm_max: machine.rpm_max ?? "",
        sensor_orientation_mode: machine.sensor_orientation_mode || "same",
        sensor_orientation: machine.sensor_orientation || "VAH",
        vibration_history_from: machine.vibration_history_from ? format(new Date(machine.vibration_history_from), "yyyy-MM-dd'T'HH:mm") : "",
        photo_url: machine.photo_url || "",
        parent_id: machine.parent_id || null,
        monitor_vibration: machine.monitor_vibration || false,
        monitor_thermo: machine.monitor_thermo || false,
        monitor_tribo: machine.monitor_tribo || false
      });
    } else {
      setEditingMachine(null);
      setFormData({
        name: "",
        description: "",
        inventory_number: "",
        location: "",
        machine_type: null,
        vibration_source: "aissens",
        vibration_schema_id: null,
        alarm_delay_count: 1,
        idle_threshold_percent: 10,
        idle_source: "velocity",
        vibration_history_from: "",
        photo_url: "",
        parent_id: null,
        monitor_vibration: false,
        monitor_thermo: false,
        monitor_tribo: false
      });
    }
    setShowMachineDialog(true);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setUploadingPhoto(true);
    try {
        const file_url = await uploadPrivateFile(file);
        setFormData(prev => ({ ...prev, photo_url: file_url }));
    } catch (error) {
        console.error("Upload failed", error);
        alert("Nepodařilo se nahrát fotku.");
    } finally {
        setUploadingPhoto(false);
    }
  };

  const handleSaveMachine = async () => {
    if (!formData.name.trim()) return;

    const dataToSave = {
      name: formData.name.trim(),
      description: formData.description.trim() || null,
      inventory_number: formData.inventory_number.trim() || null,
      location: formData.location.trim() || null,
      machine_type: formData.machine_type || null,
      vibration_source: formData.vibration_source || "aissens",
      vibration_schema_id: formData.vibration_schema_id || null,
      alarm_delay_count: Math.max(1, parseInt(formData.alarm_delay_count) || 1),
      idle_threshold_percent: Math.min(100, Math.max(0, parseFloat(formData.idle_threshold_percent) || 10)),
      idle_source: formData.idle_source || "velocity",
      motohours_enabled: !!formData.motohours_enabled,
      motohours_initial: Math.max(0, parseFloat(formData.motohours_initial) || 0),
      motohours_from: formData.motohours_from ? new Date(formData.motohours_from).toISOString() : (formData.motohours_enabled ? new Date().toISOString() : null),
      motohours_threshold_mm_s: Math.max(0, parseFloat(formData.motohours_threshold_mm_s) || 0.3),
      motohours_source: formData.motohours_source || "velocity",
      motohours_threshold_g: Math.max(0, parseFloat(formData.motohours_threshold_g) || 0.1),
      unbalance_enabled: !!formData.unbalance_enabled,
      unbalance_threshold_mm_s: Math.max(0.01, parseFloat(formData.unbalance_threshold_mm_s) || 2.8),
      unbalance_trend_alarm_days: Math.max(0, parseInt(formData.unbalance_trend_alarm_days ?? 3, 10) || 0),
      bearing_defect_enabled: !!formData.bearing_defect_enabled,
      bearing_defect_band_percent: Math.min(20, Math.max(1, parseFloat(formData.bearing_defect_band_percent) || 5)),
      bearing_defect_harmonics: Math.min(10, Math.max(1, parseInt(formData.bearing_defect_harmonics ?? 5, 10) || 5)),
      rpm_min: parseFloat(formData.rpm_min) > 0 ? parseFloat(formData.rpm_min) : null,
      rpm_max: parseFloat(formData.rpm_max) > 0 ? parseFloat(formData.rpm_max) : null,
      sensor_orientation_mode: formData.sensor_orientation_mode || "same",
      sensor_orientation: formData.sensor_orientation || "VAH",
      vibration_history_from: formData.vibration_history_from ? new Date(formData.vibration_history_from).toISOString() : null,
      photo_url: formData.photo_url || null,
      parent_id: formData.parent_id === "none" ? null : formData.parent_id,
      monitor_vibration: formData.monitor_vibration,
      monitor_thermo: formData.monitor_thermo,
      monitor_tribo: formData.monitor_tribo
    };

    if (editingMachine) {
      await updateMachineMutation.mutateAsync({
        id: editingMachine.id,
        data: dataToSave,
      });
    } else {
      await createMachineMutation.mutateAsync({
        ...dataToSave,
        line_id: lineId,
        order_index: machines.length,
      });
    }
  };

  const handleDeleteMachine = async () => {
    if (deleteMachineId) {
      await deleteMachineMutation.mutateAsync(deleteMachineId);
    }
  };

  const handleOpenCopyDialog = (machine) => {
    setCopyingMachine(machine);
    setCopyName(`${machine.name} - Kopie`);
    setShowCopyDialog(true);
  };

  const handleCopyMachine = async () => {
    if (!copyName.trim() || !copyingMachine) return;

    // Check for existing machine with same name on this line
    const existingMachine = machines.find(m => m.name.toLowerCase() === copyName.trim().toLowerCase());
    if (existingMachine) {
        alert("Stroj s tímto názvem na této lince již existuje.");
        return;
    }

    try {
      // 1. Vytvořit nový stroj
      const newMachine = await base44.entities.Machine.create({
        name: copyName.trim(),
        description: copyingMachine.description || null,
        line_id: copyingMachine.line_id,
        order_index: machines.length,
        inventory_number: null,
        location: copyingMachine.location || null,
        machine_type: copyingMachine.machine_type || null
      });

      // 2. Najít všechny kontrolní body původního stroje
      const machinePoints = controlPoints.filter(
        (p) => p.machine_id === copyingMachine.id
      );

      // 3. Vytvořit kopie kontrolních bodů
      for (const point of machinePoints) {
        await base44.entities.ControlPoint.create({
          machine_id: newMachine.id,
          type: point.type,
          number: point.number || null,
          name: point.name,
          description: point.description || null,
          lubricant_type: point.lubricant_type || null,
          lubricant_amount: point.lubricant_amount || null,
          interval_hours: point.interval_hours || null,
          inspection_tasks: point.inspection_tasks || null,
          prevention_confirmation_method: point.prevention_confirmation_method || "manual",
        });
      }

      await createAuditLog(
        "Machine",
        newMachine.id,
        `Zkopíroval stroj "${copyingMachine.name}" jako "${copyName}" (včetně ${machinePoints.length} kontrolních bodů)`
      );

      // Refresh dat
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      queryClient.invalidateQueries({ queryKey: ["controlPoints"] });
      queryClient.invalidateQueries({ queryKey: ["auditLogs"] });

      setShowCopyDialog(false);
      setCopyingMachine(null);
      setCopyName("");
    } catch (error) {
      console.error("Error copying machine:", error);
      alert("Chyba při kopírování stroje: " + error.message);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      </div>
    );
  }

  return (
    <div className={`${viewMode === "demip" ? "demip-admin admin-structure " : ""}p-4 md:p-8 bg-gradient-to-br from-slate-50 to-slate-100 min-h-screen`}>
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate(createPageUrl(`AdminLines?company=${line?.company_id}`))}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Zpět na linky
          </Button>

          {/* Breadcrumbs */}
          <div className="admin-structure-breadcrumb flex items-center gap-2 text-sm text-slate-600 mb-4 flex-wrap">
            <Building2 className="w-4 h-4" />
            <button
              onClick={() => navigate(createPageUrl("AdminCompanies"))}
              className="hover:text-slate-900 transition-colors"
            >
              {company?.name || "Podnik"}
            </button>
            <ChevronRight className="w-4 h-4" />
            <button
              onClick={() => navigate(createPageUrl(`AdminLines?company=${line?.company_id}`))}
              className="hover:text-slate-900 transition-colors"
            >
              {line?.name || "Linka"}
            </button>
            <ChevronRight className="w-4 h-4" />
            <span className="font-semibold text-slate-900">Stroje</span>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                Stroje linky: {line?.name}
              </h1>
              <p className="text-slate-600 mt-1">{machines.length} strojů</p>
            </div>
            <Button
              onClick={() => handleOpenDialog()}
              className="bg-gradient-to-r from-red-600 to-red-700"
            >
              <Plus className="w-4 h-4 mr-2" />
              Přidat stroj
            </Button>
          </div>
        </div>



        {machines.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Factory className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 mb-2">
                Zatím nemáte žádné stroje
              </h3>
              <p className="text-slate-500 mb-6">
                Začněte přidáním prvního stroje
              </p>
              <Button
                onClick={() => handleOpenDialog()}
                className="bg-gradient-to-r from-red-600 to-red-700"
              >
                <Plus className="w-4 h-4 mr-2" />
                Vytvořit první stroj
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {machines.map((machine, index) => {
              const machinePoints = controlPoints.filter(
                (p) => p.machine_id === machine.id
              );
              return (
                <Card
                  key={machine.id}
                  className="hover:shadow-lg transition-all border-2 border-slate-200 hover:border-slate-300"
                >
                  <CardContent className="admin-machine-entry p-6">
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 mt-1 flex flex-col gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => handleMoveUp(index, machines)}
                          disabled={index === 0}
                        >
                          <ArrowUp className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => handleMoveDown(index, machines)}
                          disabled={index === machines.length - 1}
                        >
                          <ArrowDown className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="text-xl font-bold text-slate-900">
                            {machine.name}
                          </h3>
                          {machine.machine_type && (
                            <Badge variant="secondary" className="text-xs">
                              {machine.machine_type === 'switchboard' ? 'Rozvaděč' :
                               machine.machine_type === 'transformer' ? 'Transformátor' :
                               machine.machine_type === 'press' ? 'Lis' :
                               machine.machine_type}
                            </Badge>
                          )}
                          {machine.parent_id && (
                            <Badge variant="outline" className="text-xs bg-slate-50">
                              Podřízený
                            </Badge>
                          )}
                        </div>
                        {machine.inventory_number && (
                          <p className="text-sm text-slate-600">
                            Inventární číslo: {machine.inventory_number}
                          </p>
                        )}
                        {machine.location && (
                          <p className="text-sm text-slate-600">
                            Umístění: {machine.location}
                          </p>
                        )}
                        {machine.description && (
                          <p className="text-sm text-slate-600 mb-3">
                            {machine.description}
                          </p>
                        )}
                        <p className="text-sm text-slate-600">
                          {machinePoints.length} kontrolních bodů
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            navigate(
                              createPageUrl(
                                `AdminControlPoints?machine=${machine.id}`
                              )
                            )
                          }
                        >
                          <Settings className="w-4 h-4 mr-2" />
                          Kontrolní body
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenCopyDialog(machine)}
                          title="Kopírovat stroj"
                        >
                          <Copy className="w-4 h-4 text-blue-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenDialog(machine)}
                        >
                          <Pencil className="w-4 h-4 text-slate-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteMachineId(machine.id)}
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
              })}
              </div>
              )}

        <Dialog open={showMachineDialog} onOpenChange={setShowMachineDialog}>
          <DialogContent className={`max-w-2xl ${viewMode === "demip" ? "demip-admin-structure-dialog" : ""}`}>
            <DialogHeader>
              <DialogTitle>
                {editingMachine ? "Upravit stroj" : "Nový stroj"}
              </DialogTitle>
              <DialogDescription>
                {editingMachine
                  ? "Upravte informace o stroji"
                  : "Vytvořte nový stroj"}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto px-1">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Název stroje *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="např. Lis LH-500"
                  />
                </div>
                <div>
                  <Label htmlFor="inventory_number">Inventární číslo</Label>
                  <Input
                    id="inventory_number"
                    value={formData.inventory_number}
                    onChange={(e) =>
                      setFormData({ ...formData, inventory_number: e.target.value })
                    }
                    placeholder="např. ST-001"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="machine_type">Typ zařízení</Label>
                  <Select
                    value={formData.machine_type || ""}
                    onValueChange={(value) =>
                      setFormData({ ...formData, machine_type: value || null })
                    }
                  >
                    <SelectTrigger id="machine_type">
                      <SelectValue placeholder="Vyberte typ" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="press">Lis</SelectItem>
                      <SelectItem value="conveyor">Dopravník</SelectItem>
                      <SelectItem value="pump">Čerpadlo</SelectItem>
                      <SelectItem value="fan">Ventilátor</SelectItem>
                      <SelectItem value="compressor">Kompresor</SelectItem>
                      <SelectItem value="motor">Motor</SelectItem>
                      <SelectItem value="gearbox">Převodovka</SelectItem>
                      <SelectItem value="crane">Jeřáb</SelectItem>
                      <SelectItem value="robot">Robot</SelectItem>
                      <SelectItem value="cnc_machine">CNC stroj</SelectItem>
                      <SelectItem value="welding_machine">Svářečka</SelectItem>
                      <SelectItem value="switchboard">Rozvaděč</SelectItem>
                      <SelectItem value="transformer">Transformátor</SelectItem>
                      <SelectItem value="other">Jiné</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label htmlFor="parent_id">Nadřazený stroj</Label>
                  <Select
                    value={formData.parent_id || "none"}
                    onValueChange={(value) =>
                      setFormData({ ...formData, parent_id: value === "none" ? null : value })
                    }
                  >
                    <SelectTrigger id="parent_id">
                      <SelectValue placeholder="Vyberte nadřazený stroj" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">-- Žádný (hlavní stroj) --</SelectItem>
                      {machines
                        .filter(m => m.id !== editingMachine?.id)
                        .map(m => (
                          <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="location">Umístění</Label>
                  <Input
                    id="location"
                    value={formData.location}
                    onChange={(e) =>
                      setFormData({ ...formData, location: e.target.value })
                    }
                    placeholder="např. Hala A, sekce 2"
                  />
                </div>
              </div>

              {user?.user_type === "superAdmin" && (
                <div>
                  <Label htmlFor="vibration_history_from">Historie snímačů od</Label>
                  <Input
                    id="vibration_history_from"
                    type="datetime-local"
                    value={formData.vibration_history_from || ""}
                    onChange={(e) => setFormData({ ...formData, vibration_history_from: e.target.value })}
                  />
                  <p className="text-xs text-slate-500 mt-1">Trendy, FFT spektra a AI analýza budou brát jen měření od tohoto okamžiku (např. po přemístění snímačů). Prázdné = celá historie.</p>
                </div>
              )}

              <div>
                <Label htmlFor="description">Popis</Label>
                <Textarea
                id="description"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder="Volitelný popis stroje"
                rows={3}
                />
                </div>

                <div>
                <Label>Fotografie stroje (pro vibrační kartu)</Label>
                <div className="flex items-center gap-4 mt-2">
                  {formData.photo_url && (
                      <PrivateImage src={formData.photo_url} alt="Preview" className="h-20 w-20 object-cover rounded border" />
                  )}
                  {formData.photo_url && (
                      <Button type="button" variant="outline" size="sm" className="shrink-0 text-red-600" onClick={() => setFormData(prev => ({ ...prev, photo_url: "" }))}>
                        <Trash2 className="w-4 h-4" />Odebrat fotku
                      </Button>
                  )}
                  <Input 
                      type="file" 
                      accept="image/*" 
                      onChange={handlePhotoUpload} 
                      disabled={uploadingPhoto}
                  />
                  {uploadingPhoto && <Loader2 className="w-4 h-4 animate-spin" />}
                </div>
                </div>

                <div className={`border-t pt-4 mt-4 ${user?.user_type === "superAdmin" ? "" : "hidden"}`}>
                <h4 className="font-semibold mb-3 text-slate-800">Nastavení vibrodiagnostiky</h4>
                <div className="space-y-4">
                  <div>
                    <Label>Zdroj dat</Label>
                    <Select
                        value={formData.vibration_source || "aissens"}
                        onValueChange={(val) => setFormData({...formData, vibration_source: val})}
                    >
                        <SelectTrigger>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="aissens">Aissens senzory (MQTT)</SelectItem>
                            <SelectItem value="vse">VSE jednotky (OPC UA)</SelectItem>
                        </SelectContent>
                    </Select>
                    <p className="text-xs text-slate-500 mt-1">
                        Určuje, jakým způsobem se na kartě stroje zobrazují vibrační data.
                    </p>
                  </div>
                  {formData.vibration_source === "vse" && (
                    <div className="bg-teal-50 border border-teal-200 rounded-md p-3 text-xs text-teal-900">
                        Vyberte šablonu vizualizace VSE. Na kartě stroje se zobrazí jako podzáložky vibrodiagnostiky; countery z jednotky se přiřazují tam.
                    </div>
                  )}
                  <div>
                    <Label>Schéma měření</Label>
                    <Select
                        value={formData.vibration_schema_id || "none"}
                        onValueChange={(val) => setFormData({...formData, vibration_schema_id: val === "none" ? null : val})}
                    >
                        <SelectTrigger>
                            <SelectValue placeholder="Vyberte schéma" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="none">-- Žádné --</SelectItem>
                            {vibrationSchemas
                              .filter(s => (s.source || "aissens") === (formData.vibration_source || "aissens"))
                              .map(s => (
                                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="alarm_delay_count">Zpoždění alarmu (počet měření)</Label>
                    <Input
                        id="alarm_delay_count"
                        type="number"
                        min={1}
                        max={20}
                        value={formData.alarm_delay_count ?? 1}
                        onChange={(e) => setFormData({ ...formData, alarm_delay_count: e.target.value })}
                    />
                    <p className="text-xs text-slate-500 mt-1">
                        Limit musí být překročen v tolika po sobě jdoucích měřeních, aby se alarm aktivoval. 1 = alarm ihned při prvním překročení.
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="idle_threshold_percent">Práh klidu stroje v trendu (%)</Label>
                    <Input
                        id="idle_threshold_percent"
                        type="number"
                        min={0}
                        max={100}
                        value={formData.idle_threshold_percent ?? 10}
                        onChange={(e) => setFormData({ ...formData, idle_threshold_percent: e.target.value })}
                    />
                    <p className="text-xs text-slate-500 mt-1">
                        Stroj se bere jako stojící, když je zvolená veličina pod tímto % svého maxima ve zobrazeném období.
                    </p>
                  </div>
                  <IdleSourceSelect formData={formData} setFormData={setFormData} />
                </div>
                <MotohoursSettings formData={formData} setFormData={setFormData} />
                <RpmRangeSettings formData={formData} setFormData={setFormData} />
                <UnbalanceSettings formData={formData} setFormData={setFormData} />
                <BearingDefectSettings formData={formData} setFormData={setFormData} machineId={editingMachine?.id} />
                <SensorOrientationSettings formData={formData} setFormData={setFormData} />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowMachineDialog(false)}
              >
                Zrušit
              </Button>
              <Button
                onClick={handleSaveMachine}
                disabled={!formData.name.trim()}
                className="bg-gradient-to-r from-red-600 to-red-700"
              >
                {editingMachine ? "Uložit změny" : "Vytvořit stroj"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Dialog pro kopírování stroje */}
        <Dialog open={showCopyDialog} onOpenChange={setShowCopyDialog}>
          <DialogContent className={viewMode === "demip" ? "demip-admin-structure-dialog" : undefined}>
            <DialogHeader>
              <DialogTitle>Kopírovat stroj</DialogTitle>
              <DialogDescription>
                Vytvoří se kopie stroje "{copyingMachine?.name}" včetně všech kontrolních bodů
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="copyName">Název nového stroje *</Label>
                <Input
                  id="copyName"
                  value={copyName}
                  onChange={(e) => setCopyName(e.target.value)}
                  placeholder="např. Lis LH-501"
                />
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-900">
                  <strong>Co se zkopíruje:</strong>
                </p>
                <ul className="text-sm text-blue-800 mt-2 space-y-1 list-disc list-inside">
                  <li>Všechny kontrolní body stroje</li>
                  <li>Nastavení mazání a intervalů</li>
                  <li>Inspekční úkoly</li>
                </ul>
                <p className="text-xs text-blue-700 mt-2">
                  Poznámka: Historie záznamů, závady a dokumentace se nekopírují
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowCopyDialog(false)}
              >
                Zrušit
              </Button>
              <Button
                onClick={handleCopyMachine}
                disabled={!copyName.trim()}
                className="bg-gradient-to-r from-blue-600 to-blue-700"
              >
                <Copy className="w-4 h-4 mr-2" />
                Zkopírovat stroj
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog
          open={!!deleteMachineId}
          onOpenChange={() => setDeleteMachineId(null)}
        >
          <AlertDialogContent className={viewMode === "demip" ? "demip-admin-structure-dialog" : undefined}>
            <AlertDialogHeader>
              <AlertDialogTitle>Opravdu smazat stroj?</AlertDialogTitle>
              <AlertDialogDescription>
                Tato akce je nevratná. Budou smazány také všechny kontrolní body
                patřící k tomuto stroji.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Zrušit</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteMachine}
                className="bg-red-600 hover:bg-red-700"
              >
                Smazat
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}