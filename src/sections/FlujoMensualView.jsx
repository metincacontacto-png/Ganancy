import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Calendar, X, Plus, Trash2, Edit2, Bell, Check, Send, Paperclip, FileText,
  Home, Zap, ShoppingCart, Car, Activity, Scale, Users, Megaphone, 
  GraduationCap, Laptop, CreditCard, Sparkles, Briefcase, TrendingUp, Coins,
  Search, BarChart3, ChevronDown, ChevronUp
} from 'lucide-react';
import { formatCLP } from '../data/financialData';

function renderFormattedToastMessage(message) {
  if (!message) return null;
  // Escapar caracteres html inseguros para evitar inyección XSS
  const escaped = message
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

  // Dividir buscando bloques de negritas markdown **texto**
  const parts = escaped.split(/\*\*([^*]+)\*\*/g);
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      return <strong key={index}>{part}</strong>;
    }
    return part;
  });
}

const parseMonthYear = (str) => {
  if (!str) return new Date();
  const parts = str.split(' ');
  const abbr = parts[0];
  const yr = parseInt(parts[1], 10);
  const monthMap = {
    "Ene": 0, "Feb": 1, "Mar": 2, "Abr": 3, "May": 4, "Jun": 5,
    "Jul": 6, "Ago": 7, "Sep": 8, "Oct": 9, "Nov": 10, "Dic": 11,
    "Mayo": 4
  };
  return new Date(yr, monthMap[abbr] !== undefined ? monthMap[abbr] : 0, 1);
};

const getQuarterInfo = (monthStr, startMonthStr) => {
  const date = parseMonthYear(monthStr);
  const startDate = parseMonthYear(startMonthStr);
  
  const diffMonths = (date.getFullYear() - startDate.getFullYear()) * 12 + (date.getMonth() - startDate.getMonth());
  
  const qIndex = Math.floor(diffMonths / 3);
  
  const qStartMonth = new Date(startDate.getFullYear(), startDate.getMonth() + qIndex * 3, 1);
  const qEndMonth = new Date(startDate.getFullYear(), startDate.getMonth() + qIndex * 3 + 2, 1);
  
  const monthNamesAbbr = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
  
  const startLabel = `${monthNamesAbbr[qStartMonth.getMonth()]} ${String(qStartMonth.getFullYear()).slice(-2)}`;
  const endLabel = `${monthNamesAbbr[qEndMonth.getMonth()]} ${String(qEndMonth.getFullYear()).slice(-2)}`;
  
  const qNumber = qIndex >= 0 ? qIndex + 1 : qIndex;
  const id = `Q_${qIndex}`;
  const label = `Trimestre ${qNumber} (${startLabel} - ${endLabel})`;
  
  return { id, label, qIndex };
};
export const INCOME_CATEGORIES = [
  { value: "sueldo", label: "Sueldo / Salarios", icon: Coins },
  { value: "ventas", label: "Ventas / Clientes", icon: Briefcase },
  { value: "inversiones", label: "Inversiones", icon: TrendingUp },
  { value: "rentas", label: "Rentas / Alquileres", icon: Home },
  { value: "otros", label: "Otros Ingresos", icon: Sparkles }
];

export const EXPENSE_CATEGORIES = [
  { value: "vivienda", label: "Vivienda / Alquiler", icon: Home },
  { value: "servicios", label: "Servicios (Luz, Agua, Internet)", icon: Zap },
  { value: "alimentacion", label: "Alimentación / Supermercado", icon: ShoppingCart },
  { value: "transporte", label: "Transporte / Combustible", icon: Car },
  { value: "salud_seguros", label: "Salud / Seguros / Isapre", icon: Activity },
  { value: "impuestos", label: "Impuestos / Tasas", icon: Scale },
  { value: "personal_sueldos", label: "Personal / Sueldos", icon: Users },
  { value: "marketing", label: "Marketing / Publicidad", icon: Megaphone },
  { value: "educacion", label: "Educación", icon: GraduationCap },
  { value: "ocio", label: "Entretenimiento / Ocio", icon: Sparkles },
  { value: "suscripciones", label: "Suscripciones / Software", icon: Laptop },
  { value: "prestamos", label: "Préstamos / Deudas", icon: CreditCard },
  { value: "otros", label: "Otros Egresos", icon: Sparkles }
];

export const getCategoryFromName = (name) => {
  if (!name) return "";
  const parts = name.split(' ||| ');
  for (let part of parts) {
    if (part.startsWith('category:')) {
      return part.replace('category:', '');
    }
  }
  return "";
};

export const appendCategoryToName = (name, category) => {
  if (!name) return "";
  const parts = name.split(' ||| ').filter(p => !p.startsWith('category:'));
  if (category) {
    parts.push(`category:${category}`);
  }
  return parts.join(' ||| ');
};
export default function FlujoMensualView({ 
  historicalFlowsState, 
  monthlyDetailsState, 
  updateMonthlyTransaction,
  currentContext,
  addHistoricalMonth,
  toggleCuota,
  deleteHistoricalMonth
}) {
  const getCleanName = (name) => {
    if (!name) return "";
    const parts = name.split(' ||| ');
    return parts[0].replace(' [Personal]', '').replace(' [Empresa]', '');
  };

  const parseFixedStartMonth = (fullName) => {
    if (!fullName) return null;
    const parts = fullName.split(' ||| ');
    return parts[1] || null;
  };

  const renderContextBadge = (name) => {
    if (!name) return null;
    if (currentContext !== 'consolidado') return null; // Only show context tags in consolidated view
    if (name.includes('[Personal]')) {
      return (
        <span style={{
          background: 'rgba(251, 113, 133, 0.1)',
          color: '#fb7185',
          fontSize: '9px',
          fontWeight: 700,
          padding: '2px 5px',
          borderRadius: '4px',
          marginLeft: '6px',
          display: 'inline-flex',
          alignItems: 'center',
          verticalAlign: 'middle'
        }}>
          Personal
        </span>
      );
    }
    if (name.includes('[Empresa]')) {
      return (
        <span style={{
          background: 'rgba(56, 189, 248, 0.1)',
          color: '#38bdf8',
          fontSize: '9px',
          fontWeight: 700,
          padding: '2px 5px',
          borderRadius: '4px',
          marginLeft: '6px',
          display: 'inline-flex',
          alignItems: 'center',
          verticalAlign: 'middle'
        }}>
          Negocio
        </span>
      );
    }
  };

  const renderCategoryBadge = (name, itemType) => {
    const categoryKey = getCategoryFromName(name);
    if (!categoryKey) return null;
    const catList = itemType === 'ingresos' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const matched = catList.find(c => c.value === categoryKey);
    const label = matched ? matched.label : categoryKey;
    const IconComponent = matched ? matched.icon : Sparkles;
    
    return (
      <span style={{
        background: 'rgba(255, 255, 255, 0.05)',
        color: 'var(--text-secondary)',
        border: '1px solid var(--border-color)',
        fontSize: '10.5px',
        fontWeight: 600,
        padding: '3px 7px',
        borderRadius: '6px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        verticalAlign: 'middle'
      }}>
        <IconComponent size={11} style={{ opacity: 0.8 }} />
        {label}
      </span>
    );
  };

  // Accounting start date states
  const [accountingStartDate, setAccountingStartDate] = useState(() => {
    const localVal = localStorage.getItem('accountingStartDate');
    if (localVal) return localVal;
    
    // Default to the earliest month in historicalFlowsState
    if (historicalFlowsState && historicalFlowsState.length > 0) {
      const sorted = [...historicalFlowsState].sort((a, b) => {
        return parseMonthYear(a.month) - parseMonthYear(b.month);
      });
      return sorted[0].month;
    }
    
    const monthNamesAbbr = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
    const now = new Date();
    return `${monthNamesAbbr[now.getMonth()]} ${now.getFullYear()}`;
  });

  const [isChangingStartDate, setIsChangingStartDate] = useState(false);
  const [tempStartMonth, setTempStartMonth] = useState("Jun");
  const [tempStartYear, setTempStartYear] = useState(new Date().getFullYear());

  const handleSaveStartDate = () => {
    const newDateStr = `${tempStartMonth} ${tempStartYear}`;
    localStorage.setItem('accountingStartDate', newDateStr);
    setAccountingStartDate(newDateStr);
    setIsChangingStartDate(false);
    
    // Re-evaluate quarters and select the latest
    const newFlows = historicalFlowsState.map(item => {
      const qInfo = getQuarterInfo(item.month, newDateStr);
      return { ...item, q: qInfo.id, qLabel: qInfo.label };
    });
    if (newFlows.length > 0) {
      const sorted = [...newFlows].sort((a, b) => {
        const indexA = parseInt(a.q.replace('Q_', ''), 10);
        const indexB = parseInt(b.q.replace('Q_', ''), 10);
        return indexA - indexB;
      });
      setSelectedTrimestre(sorted[sorted.length - 1].q);
    }
  };

  // Compute custom quarters and map
  const { processedFlows, uniqueQuarters, quartersMap } = React.useMemo(() => {
    const processed = historicalFlowsState.map(item => {
      const qInfo = getQuarterInfo(item.month, accountingStartDate);
      return {
        ...item,
        q: qInfo.id,
        qLabel: qInfo.label
      };
    });

    const qMap = {};
    processed.forEach(item => {
      if (item.q && !qMap[item.q]) {
        qMap[item.q] = item.qLabel;
      }
    });

    const unique = Object.keys(qMap).sort((a, b) => {
      const indexA = parseInt(a.replace('Q_', ''), 10);
      const indexB = parseInt(b.replace('Q_', ''), 10);
      return indexA - indexB;
    });

    return { processedFlows: processed, uniqueQuarters: unique, quartersMap: qMap };
  }, [historicalFlowsState, accountingStartDate]);

  const [selectedTrimestre, setSelectedTrimestre] = useState(() => {
    if (historicalFlowsState && historicalFlowsState.length > 0) {
      const latestMonth = historicalFlowsState[historicalFlowsState.length - 1].month;
      const localVal = localStorage.getItem('accountingStartDate');
      let startMonth = localVal;
      if (!startMonth) {
        const sorted = [...historicalFlowsState].sort((a, b) => {
          return parseMonthYear(a.month) - parseMonthYear(b.month);
        });
        startMonth = sorted[0].month;
      }
      return getQuarterInfo(latestMonth, startMonth).id;
    }
    return "Q_0";
  });
  const [selectedMonthDetail, setSelectedMonthDetail] = useState(null);
  // Helper component: Always-open balanced card with intuitive internal scroll
  // (defined at module scope below to keep scroll position stable across re-renders)

  // Sub-modal states for adding/editing transaction inside details sheet
  const [addMonthModalOpen, setAddMonthModalOpen] = useState(false);
  const [newMonthSelect, setNewMonthSelect] = useState("Ene");
  const [newYearSelect, setNewYearSelect] = useState(new Date().getFullYear());

  const handleOpenAddMonth = () => {
    setAddMonthModalOpen(true);
  };

  const handleAddMonthSubmit = async (e) => {
    e.preventDefault();
    const monthName = `${newMonthSelect} ${newYearSelect}`;
    
    if (historicalFlowsState.some(f => f.month === monthName)) {
      alert("El periodo seleccionado ya existe en el registro.");
      return;
    }
    
    const success = await addHistoricalMonth(monthName);
    if (success) {
      const targetQ = getQuarterInfo(monthName, accountingStartDate).id;
      setSelectedTrimestre(targetQ);
      setAddMonthModalOpen(false);
    }
  };

  const handleDeleteMonth = async (monthName) => {
    if (window.confirm(`¿Estás completamente seguro de que deseas eliminar el periodo contable "${monthName}"? Se borrarán de forma permanente todas las transacciones asociadas a este mes.`)) {
      if (deleteHistoricalMonth) {
        const success = await deleteHistoricalMonth(monthName);
        if (success) {
          setSelectedMonthDetail(null);
        }
      }
    }
  };

  const [transModalOpen, setTransModalOpen] = useState(false);
  const [transModalType, setTransModalType] = useState("ingresos"); // "ingresos" or "egresos"
  const [transModalMode, setTransModalMode] = useState("add"); // "add" or "edit"
  const [editingIndex, setEditingIndex] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [formName, setFormName] = useState("");
  const [formValue, setFormValue] = useState("");
  const [formIsVariable, setFormIsVariable] = useState(true);
  const [formPaid, setFormPaid] = useState(false);
  const [formDueDate, setFormDueDate] = useState("");
  const [formContext, setFormContext] = useState("empresa");
  const [formCategory, setFormCategory] = useState("");
  const [showCategoryBreakdown, setShowCategoryBreakdown] = useState(false);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedContextFilter, setSelectedContextFilter] = useState(null);
  
  // New reminder configuration states
  const [formReminderEnabled, setFormReminderEnabled] = useState(false);
  const [formReminderEmail, setFormReminderEmail] = useState("");
  const [formReminderTime, setFormReminderTime] = useState("3_days_before");

  // Reminder Toast Simulator State
  const [toastMessage, setToastMessage] = useState(null);
  const [activeReminderIdx, setActiveReminderIdx] = useState(null); // track which item is configuring reminders
  const [activeReminderType, setActiveReminderType] = useState(""); // "ingresos" or "egresos"

  // SII Receipt Visor States
  const [viewReceiptUrl, setViewReceiptUrl] = useState("");
  const [viewReceiptName, setViewReceiptName] = useState("");

  const handleViewReceipt = (url, name) => {
    setViewReceiptUrl(url);
    setViewReceiptName(name);
  };

  // Format Helper
  const formatMoney = (val) => formatCLP ? formatCLP(val) : '$' + Math.round(val).toLocaleString('es-CL');


  
  // Filter months by quarter
  const filteredMonths = processedFlows.filter(item => item.q === selectedTrimestre);

  // Sort months chronologically descending (newest first)
  const sortedFilteredMonths = React.useMemo(() => {
    const parseMonthYearLocal = (str) => {
      const p = str.split(' ');
      const abbr = p[0];
      const yr = parseInt(p[1], 10);
      const monthMap = {
        "Ene": 0, "Feb": 1, "Mar": 2, "Abr": 3, "May": 4, "Jun": 5,
        "Jul": 6, "Ago": 7, "Sep": 8, "Oct": 9, "Nov": 10, "Dic": 11
      };
      return new Date(yr, monthMap[abbr] || 0);
    };
    return [...filteredMonths].sort((a, b) => parseMonthYearLocal(b.month) - parseMonthYearLocal(a.month));
  }, [filteredMonths]);

  const latestMonth = sortedFilteredMonths[0];
  const otherMonths = sortedFilteredMonths.slice(1);

  // Modals for adding/editing transactions inside the month details
  const [transList, setTransList] = useState([]);
  
  const handleOpenMonthDetail = (monthName) => {
    setSelectedMonthDetail(monthName);
  };

  const handleCloseMonthDetail = () => {
    setSelectedMonthDetail(null);
  };

  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [reminderMethod, setReminderMethod] = useState("email"); // "email" | "whatsapp"
  const [reminderDaysBefore, setReminderDaysBefore] = useState("3"); // "1" | "3" | "7" | "custom"
  const [reminderCustomDate, setReminderCustomDate] = useState("");

  const handleSaveReminder = (transName, transType, originalIndex) => {
    const method = reminderMethod === "email" ? "Correo electrónico" : "WhatsApp";
    let optionLabel = "";
    let dueDate = null;

    if (currentMonthFlow) {
      // Find the transaction due date
      const monthDetails = monthlyDetailsState[selectedMonthDetail] || { ingresos: [], egresos: [] };
      const transList = transType === "ingresos" ? monthDetails.ingresos : monthDetails.egresos;
      const transItem = transList[originalIndex];
      if (transItem && transItem.dueDate) {
        dueDate = transItem.dueDate;
      }
    }

    if (reminderDaysBefore === "custom") {
      optionLabel = `el ${reminderCustomDate}`;
    } else {
      optionLabel = `${reminderDaysBefore} días antes`;
    }

    const dateStr = dueDate ? ` el ${dueDate}` : ' en su vencimiento';
    setToastMessage(`🔔 Recordatorio programado con éxito: Se enviará una notificación por **${method}** para la transacción **"${transName}"** ${optionLabel}${dateStr}.`);
    setActiveReminderIdx(null); // Close popover

    // Auto clear toast after 5 seconds
    setTimeout(() => {
      setToastMessage(null);
    }, 5000);
  };

  const currentDetails = selectedMonthDetail ? (monthlyDetailsState[selectedMonthDetail] || { ingresos: [], egresos: [] }) : null;
  const currentMonthFlow = selectedMonthDetail ? processedFlows.find(m => m.month === selectedMonthDetail) : null;

  // Helper to get fixed and variable totals for a specific month
  const getMonthDetailedTotals = (monthName) => {
    const monthDetails = monthlyDetailsState[monthName] || { ingresos: [], egresos: [] };
    const incomes = monthDetails.ingresos || [];
    const expenses = monthDetails.egresos || [];

    const ingresosFijos = incomes.filter(x => !x.isVariable).reduce((sum, x) => sum + x.value, 0);
    const ingresosVariables = incomes.filter(x => x.isVariable).reduce((sum, x) => sum + x.value, 0);
    const egresosFijos = expenses.filter(x => !x.isVariable).reduce((sum, x) => sum + x.value, 0);
    const egresosVariables = expenses.filter(x => x.isVariable).reduce((sum, x) => sum + x.value, 0);
    
    return {
      ingresosFijos,
      ingresosVariables,
      egresosFijos,
      egresosVariables
    };
  };

  // Details sheet CRUD triggers
  const handleOpenAdd = (type, isVariable = true) => {
    setTransModalType(type);
    setTransModalMode("add");
    setEditingIndex(null);
    setEditingId(null);
    setFormName("");
    setFormValue("");
    setFormIsVariable(isVariable);
    setFormPaid(false);
    setFormDueDate("");
    setFormReminderEnabled(false);
    setFormReminderEmail("");
    setFormReminderTime("3_days_before");
    setFormContext(currentContext === 'personal' ? 'personal' : 'empresa');
    setFormCategory("");
    setCategoryDropdownOpen(false);
    setTransModalOpen(true);
  };

  const handleOpenEdit = (type, index, item) => {
    setTransModalType(type);
    setTransModalMode("edit");
    setEditingIndex(index);
    setEditingId(item.id || null);
    
    const hasPersonalTag = item.name.includes('[Personal]');
    const cleanName = item.name.split(' ||| ')[0].replace(' [Personal]', '').replace(' [Empresa]', '');
    setFormName(cleanName);
    setFormContext(hasPersonalTag ? 'personal' : 'empresa');
    setFormCategory(getCategoryFromName(item.name));

    setFormValue(item.value);
    setFormIsVariable(item.isVariable !== undefined ? item.isVariable : true);
    setFormPaid(item.paid);
    setFormDueDate(item.dueDate || "");
    setFormReminderEnabled(item.reminderEnabled || false);
    setFormReminderEmail(item.reminderEmail || "");
    setFormReminderTime(item.reminderTime || "3_days_before");
    setCategoryDropdownOpen(false);
    setTransModalOpen(true);
  };

  const handleTransSubmit = (e) => {
    e.preventDefault();
    if (!formName.trim() || !formValue) return;

    const value = Math.round(Number(formValue));

    if (transModalMode === "add") {
      updateMonthlyTransaction(selectedMonthDetail, transModalType, "add", {
        name: appendCategoryToName(formName, formCategory),
        value,
        isVariable: formIsVariable,
        paid: formPaid,
        dueDate: formDueDate,
        reminderEnabled: formReminderEnabled,
        reminderEmail: formReminderEmail,
        reminderTime: formReminderTime,
        context: formContext
      });
    } else {
      updateMonthlyTransaction(selectedMonthDetail, transModalType, "edit", {
        id: editingId,
        index: editingIndex,
        item: {
          name: appendCategoryToName(formName, formCategory),
          value,
          isVariable: formIsVariable,
          paid: formPaid,
          dueDate: formDueDate,
          reminderEnabled: formReminderEnabled,
          reminderEmail: formReminderEmail,
          reminderTime: formReminderTime,
          context: formContext
        }
      });
    }

    setTransModalOpen(false);
  };

  const handleTransDelete = (type, index, name, id) => {
    if (window.confirm(`¿Estás seguro de que deseas eliminar "${name}"?`)) {
      updateMonthlyTransaction(selectedMonthDetail, type, "delete", { id, index });
    }
  };

  const handleTogglePaid = (type, index, id) => {
    const list = currentDetails[type] || [];
    const item = list[index];
    if (item && item.isDebtLink) {
      if (toggleCuota) {
        const cuotaIdx = item.cuotaIndex !== undefined ? item.cuotaIndex : 0;
        toggleCuota(item.debtId, cuotaIdx);
      }
      return;
    }
    updateMonthlyTransaction(selectedMonthDetail, type, "toggle", { id, index });
  };

  // Reminder Scheduling Simulation
  const triggerReminderToast = (transName, method, dueDate, optionLabel) => {
    const dateStr = dueDate ? ` el ${dueDate}` : ' en su vencimiento';
    setToastMessage(`🔔 Recordatorio programado con éxito: Se enviará una notificación por **${method}** para la transacción **"${transName}"** ${optionLabel}${dateStr}.`);
    setActiveReminderIdx(null); // Close popover

    // Auto clear toast after 5 seconds
    setTimeout(() => {
      setToastMessage(null);
    }, 5000);
  };

  // Totals calculations inside the modal
  const totalIngresosMes = currentDetails ? currentDetails.ingresos.reduce((sum, item) => sum + item.value, 0) : 0;
  const totalEgresosMes = currentDetails ? currentDetails.egresos.reduce((sum, item) => sum + item.value, 0) : 0;
  const balanceNetoMes = totalIngresosMes - totalEgresosMes;

  const ingresosRecibidos = currentDetails ? currentDetails.ingresos.filter(item => item.paid).reduce((sum, item) => sum + item.value, 0) : 0;
  const egresosPagados = currentDetails ? currentDetails.egresos.filter(item => item.paid).reduce((sum, item) => sum + item.value, 0) : 0;
  const balanceCajaActual = ingresosRecibidos - egresosPagados;

  const ingresosPorRecibir = totalIngresosMes - ingresosRecibidos;
  const egresosPorPagar = totalEgresosMes - egresosPagados;
  const balancePendiente = ingresosPorRecibir - egresosPorPagar;

  const incomesWithIdx = currentDetails ? (currentDetails.ingresos || []).map((item, idx) => ({ ...item, originalIndex: idx })) : [];
  const expensesWithIdx = currentDetails ? (currentDetails.egresos || []).map((item, idx) => ({ ...item, originalIndex: idx })) : [];

  const ingresosFijos = incomesWithIdx.filter(item => !item.isVariable);
  const ingresosVariables = incomesWithIdx.filter(item => item.isVariable);

  const egresosFijos = expensesWithIdx.filter(item => !item.isVariable);
  const egresosVariables = expensesWithIdx.filter(item => item.isVariable);

  const totalIngresosFijos = ingresosFijos.reduce((sum, item) => sum + item.value, 0);
  const totalEgresosFijos = egresosFijos.reduce((sum, item) => sum + item.value, 0);
  const totalIngresosVariables = ingresosVariables.reduce((sum, item) => sum + item.value, 0);
  const totalEgresosVariables = egresosVariables.reduce((sum, item) => sum + item.value, 0);

  const categoryBreakdown = React.useMemo(() => {
    if (!currentDetails) return { ingresos: {}, egresos: {} };
    
    const breakdown = { ingresos: {}, egresos: {} };
    
    // Group incomes
    const allIncomes = [...ingresosFijos, ...ingresosVariables];
    allIncomes.forEach(it => {
      const catKey = getCategoryFromName(it.name) || "otros";
      breakdown.ingresos[catKey] = (breakdown.ingresos[catKey] || 0) + it.value;
    });
    
    // Group expenses
    const allExpenses = [...egresosFijos, ...egresosVariables];
    allExpenses.forEach(it => {
      const catKey = getCategoryFromName(it.name) || "otros";
      breakdown.egresos[catKey] = (breakdown.egresos[catKey] || 0) + it.value;
    });
    
    return breakdown;
  }, [currentDetails, ingresosFijos, ingresosVariables, egresosFijos, egresosVariables]);

  const activeCategories = React.useMemo(() => {
    const cats = new Set();
    const allItems = [
      ...ingresosFijos,
      ...ingresosVariables,
      ...egresosFijos,
      ...egresosVariables
    ];
    allItems.forEach(it => {
      const cat = getCategoryFromName(it.name);
      if (cat) cats.add(cat);
    });
    return Array.from(cats);
  }, [ingresosFijos, ingresosVariables, egresosFijos, egresosVariables]);

  const renderFlowPanel = (key, title, subtitle, items, type, isVariable, totalValue, badgeColorClass) => {
    const paidCount = items.filter(it => it.paid).length;
    const isExpense = type === "egresos";
    return (
      <FlowCategoryPanel
        key={key}
        title={title}
        subtitle={subtitle}
        itemCount={items.length}
        paidCount={paidCount}
        isExpense={isExpense}
        totalLabel={formatMoney(totalValue)}
        badgeColorClass={badgeColorClass}
        onAdd={() => handleOpenAdd(type, isVariable)}
        isEmpty={items.length === 0}
        emptyMessage={`Aún no hay ${title.toLowerCase()} en este mes.`}
      >
        {renderTransactionTable(items, type, isVariable ? "Monto Est." : "Monto", `No hay ${title.toLowerCase()} registrados.`)}
      </FlowCategoryPanel>
    );
  };

  const isItemMatched = (item) => {
    if (searchQuery.trim()) {
      const cleanName = getCleanName(item.name).toLowerCase();
      const query = searchQuery.trim().toLowerCase();
      if (!cleanName.includes(query)) return false;
    }
    
    if (selectedContextFilter) {
      const isPersonal = item.name.includes('[Personal]');
      const matchesContext = (selectedContextFilter === 'personal' && isPersonal) ||
                             (selectedContextFilter === 'empresa' && !isPersonal);
      if (!matchesContext) return false;
    }

    if (selectedCategoryFilter) {
      const cat = getCategoryFromName(item.name);
      if (cat !== selectedCategoryFilter) return false;
    }

    const isAnyFilterActive = !!(searchQuery.trim() || selectedContextFilter || selectedCategoryFilter);
    return isAnyFilterActive;
  };

  const renderTransactionTable = (items, type, montoLabel, emptyMessage) => {
    const isAnyFilterActive = !!(searchQuery.trim() || selectedContextFilter || selectedCategoryFilter);
    const sortedItems = isAnyFilterActive 
      ? [...items].sort((a, b) => {
          const matchA = isItemMatched(a);
          const matchB = isItemMatched(b);
          if (matchA && !matchB) return -1;
          if (!matchA && matchB) return 1;
          return 0;
        })
      : items;

    return (
      <table className="flow-panel-table">
        <thead>
          <tr>
            <th style={{ width: '36px', textAlign: 'center' }} aria-label="Estado"></th>
            <th style={{ textAlign: 'left' }}>Concepto</th>
            <th style={{ textAlign: 'right', width: '115px' }}>{montoLabel}</th>
            <th style={{ width: '92px', textAlign: 'center' }}>Acción</th>
          </tr>
        </thead>
        <tbody>
            {sortedItems.map(item => {
              const isExpense = type === "egresos";
              const isHighlighted = isItemMatched(item);
              return (
                <tr 
                  key={item.id} 
                  style={{ 
                    borderBottom: '1px solid var(--border-color)', 
                    height: '54px',
                    background: isHighlighted ? 'rgba(10, 132, 255, 0.05)' : 'transparent',
                    borderLeft: isHighlighted ? '3px solid var(--accent)' : 'none',
                    transition: 'all 0.15s'
                  }}
                >
                  {/* Checkbox column */}
                  <td style={{ padding: '8px 4px', textAlign: 'center', verticalAlign: 'middle' }}>
                    <span
                      onClick={() => handleTogglePaid(type, item.originalIndex, item.id)}
                      style={{
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '22px',
                        height: '22px',
                        borderRadius: '6px',
                        border: item.paid ? '1px solid var(--success)' : '1px solid var(--text-secondary)',
                        background: item.paid ? 'var(--success)' : 'transparent',
                        color: item.paid ? 'white' : 'transparent',
                        transition: 'all 0.15s'
                      }}
                      title={item.paid ? "Marcar como Pendiente" : "Marcar como Pagado"}
                    >
                      <Check size={14} strokeWidth={3} />
                    </span>
                  </td>
                  
                  {/* Concepto column */}
                  <td style={{ padding: '8px', verticalAlign: 'middle' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ 
                          fontWeight: 600, 
                          color: 'var(--text-primary)', 
                          textDecoration: item.paid ? 'line-through' : 'none',
                          opacity: item.paid ? 0.6 : 1,
                          fontSize: '15px'
                        }}>
                          {getCleanName(item.name)}
                        </span>
                        {renderContextBadge(item.name)}
                        {renderCategoryBadge(item.name, type)}
                        
                        {/* If it's real/receipt we show a badge */}
                        {item.receiptUrl && (
                          <span style={{
                            background: 'rgba(52, 199, 89, 0.1)',
                            color: 'var(--success)',
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '2px 6px',
                            borderRadius: '4px',
                            display: 'inline-flex',
                            alignItems: 'center'
                          }} title="Gasto Real / Boleta cargada en el mes">
                            Real / Boleta
                          </span>
                        )}
                        
                        {/* If it's a debt link, we show a badge */}
                        {item.isDebtLink && (
                          <span style={{
                            background: 'rgba(10, 132, 255, 0.1)',
                            color: 'var(--accent)',
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '2px 6px',
                            borderRadius: '4px',
                            display: 'inline-flex',
                            alignItems: 'center'
                          }}>
                            Deuda
                          </span>
                        )}

                        {item.paid && (
                          <span style={{
                            background: 'rgba(52, 199, 89, 0.1)',
                            color: 'var(--success)',
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '2px 6px',
                            borderRadius: '4px',
                            display: 'inline-flex',
                            alignItems: 'center'
                          }}>
                            {type === 'ingresos' ? 'Cobrado' : 'Pagado'}
                          </span>
                        )}
                      </div>
                      
                      {/* Due date and other details */}
                      <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Calendar size={12} />
                        {isExpense ? 'Vence' : 'Cobro'}: {item.dueDate || 'Sin fecha'}
                      </span>
                    </div>
                  </td>
                  
                  {/* Monto column */}
                  <td style={{ 
                    padding: '8px', 
                    textAlign: 'right', 
                    fontWeight: 700, 
                    verticalAlign: 'middle',
                    fontSize: '14.5px',
                    textDecoration: item.paid ? 'line-through' : 'none',
                    opacity: item.paid ? 0.6 : 1
                  }} className={`flow-amount-cell ${isExpense ? "num-negative" : "num-positive"}`}>
                    {formatMoney(item.value)}
                  </td>
                  
                  {/* Actions column */}
                  <td style={{ padding: '8px', verticalAlign: 'middle' }}>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center' }}>
                      {item.receiptUrl && (
                        <button 
                          onClick={() => handleViewReceipt(item.receiptUrl, item.name)} 
                          style={{ background: 'transparent', border: 'none', color: 'var(--success)', cursor: 'pointer', padding: '2px', display: 'flex', alignItems: 'center' }} 
                          title="Ver Boleta de Respaldo Tributario (SII)"
                        >
                          <Paperclip size={12} />
                        </button>
                      )}
                      
                      {!item.isDebtLink && !item.paid && !item.reminderEnabled && (
                        <div style={{ position: 'relative' }}>
                          <button 
                            onClick={() => {
                              setActiveReminderIdx(activeReminderIdx === item.originalIndex && activeReminderType === type ? null : item.originalIndex);
                              setActiveReminderType(type);
                            }}
                            style={{ background: 'transparent', border: 'none', color: 'var(--warning)', cursor: 'pointer', padding: '2px', display: 'flex' }} 
                            title="Programar recordatorio rápido"
                          >
                            <Bell size={11} />
                          </button>
                          
                          {activeReminderIdx === item.originalIndex && activeReminderType === type && (
                            <div style={{
                              position: 'absolute',
                              bottom: '22px',
                              right: '0',
                              background: 'var(--bg-secondary)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '8px',
                              boxShadow: 'var(--shadow-lg)',
                              zIndex: 10,
                              width: '180px',
                              display: 'flex',
                              flexDirection: 'column',
                              padding: '4px'
                            }}>
                              <button 
                                onClick={() => triggerReminderToast(item.name, "WhatsApp", item.dueDate, "(3 días antes)")}
                                style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', textAlign: 'left', padding: '8px 10px', fontSize: '11px', cursor: 'pointer', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}
                              >
                                WhatsApp 3 días antes
                              </button>
                              <button 
                                onClick={() => triggerReminderToast(item.name, "Correo", item.dueDate, "(Inicio de mes)")}
                                style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', textAlign: 'left', padding: '8px 10px', fontSize: '11px', cursor: 'pointer', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}
                              >
                                Correo inicio de mes
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                      
                      {item.reminderEnabled && (
                        <span 
                          style={{ display: 'flex', alignItems: 'center', color: 'var(--accent)', cursor: 'pointer' }}
                          title={`Alerta de correo configurada para: ${item.reminderEmail}`}
                        >
                          <Send size={10} />
                        </span>
                      )}
                      
                      <>
                        <button 
                          onClick={() => handleOpenEdit(type, item.originalIndex, item)} 
                          style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }} 
                          title="Editar"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button 
                          onClick={() => handleTransDelete(type, item.originalIndex, item.name, item.id)} 
                          style={{ background: 'transparent', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '4px' }} 
                          title="Eliminar"
                        >
                          <Trash2 size={13} />
                        </button>
                      </>
                    </div>
                  </td>
                </tr>
              );
            })}
            
            {items.length === 0 && (
              <tr>
                <td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: '24px 0', fontSize: '12px' }}>
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      
      {/* Toast Notification Simulator (Absolute Top Banner) */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          top: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(10, 132, 255, 0.95)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          color: 'white',
          padding: '12px 24px',
          borderRadius: '12px',
          boxShadow: 'var(--shadow-lg)',
          zIndex: 2000,
          fontSize: '13.5px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          maxWidth: '90%',
          animation: 'slideDown 0.3s cubic-bezier(0.1, 0.8, 0.2, 1)'
        }}>
          <Bell size={18} style={{ animation: 'bounce 1s infinite' }} />
          <div>{renderFormattedToastMessage(toastMessage)}</div>
          <button 
            onClick={() => setToastMessage(null)}
            style={{ background: 'transparent', border: 'none', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Selector de Trimestre & Header */}
      <div className="section-header" style={{ marginBottom: '24px' }}>
        <div>
          <h2 style={{ margin: 0 }}>Flujo de Caja Mensual</h2>
          <p className="subtitle" style={{ margin: '4px 0 0 0' }}>Historial de transacciones consolidado por periodos trimestrales</p>
          
          {isChangingStartDate ? (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              marginTop: '10px',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              padding: '6px 12px',
              borderRadius: '10px'
            }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Inicio:</span>
              <select
                value={tempStartMonth}
                onChange={e => setTempStartMonth(e.target.value)}
                style={{
                  background: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  outline: 'none'
                }}
              >
                {["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"].map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <select
                value={tempStartYear}
                onChange={e => setTempStartYear(Number(e.target.value))}
                style={{
                  background: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  outline: 'none'
                }}
              >
                {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - 5 + i).map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              <button
                onClick={handleSaveStartDate}
                style={{
                  background: 'var(--success)',
                  color: 'white',
                  border: 'none',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Guardar
              </button>
              <button
                onClick={() => setIsChangingStartDate(false)}
                style={{
                  background: 'var(--border-color)',
                  color: 'var(--text-primary)',
                  border: 'none',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Cancelar
              </button>
            </div>
          ) : (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              marginTop: '10px',
              fontSize: '12.5px',
              color: 'var(--text-secondary)',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              padding: '4px 10px',
              borderRadius: '8px'
            }}>
              <span style={{ display: 'flex', alignItems: 'center' }}>
                <Calendar size={14} style={{ color: 'var(--accent)', marginRight: '6px' }} />
                Inicio del libro:&nbsp;<strong>{accountingStartDate}</strong>
              </span>
              <button
                onClick={() => {
                  const parts = accountingStartDate.split(' ');
                  setTempStartMonth(parts[0]);
                  setTempStartYear(Number(parts[1]));
                  setIsChangingStartDate(true);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--accent)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  padding: '2px 4px',
                  fontSize: '11.5px'
                }}
              >
                Cambiar
              </button>
            </div>
          )}
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', background: 'var(--border-color)', padding: '4px', borderRadius: '10px', gap: '2px', flexWrap: 'wrap' }}>
            {uniqueQuarters.map(q => {
              return (
                <button
                  key={q}
                  onClick={() => setSelectedTrimestre(q)}
                  style={{
                    border: 'none',
                    background: selectedTrimestre === q ? 'var(--bg-secondary)' : 'transparent',
                    color: selectedTrimestre === q ? 'var(--text-primary)' : 'var(--text-secondary)',
                    padding: '6px 16px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    boxShadow: selectedTrimestre === q ? 'var(--shadow-sm)' : 'none',
                    transition: 'all 0.2s'
                  }}
                >
                  {quartersMap[q]}
                </button>
              );
            })}
          </div>
          <button
            onClick={handleOpenAddMonth}
            style={{
              background: 'rgba(var(--accent-rgb), 0.1)',
              border: '1px solid rgba(var(--accent-rgb), 0.3)',
              color: 'var(--accent)',
              padding: '6px 14px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              transition: 'all 0.2s',
              outline: 'none'
            }}
            title="Añadir nuevo periodo contable"
          >
            <Plus size={14} /> Añadir Mes
          </button>
        </div>
      </div>



      {/* Tarjeta del Mes Principal */}
      {latestMonth && (() => {
        const { ingresosFijos, ingresosVariables, egresosFijos, egresosVariables } = getMonthDetailedTotals(latestMonth.month);
        const isNegative = latestMonth.balance < 0;
        
        return (
          <div 
            className="main-month-card" 
            style={{ borderLeft: `4px solid ${isNegative ? 'var(--danger)' : 'var(--success)'}` }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calendar size={22} color="var(--accent)" />
                <span style={{ fontSize: '22px', fontWeight: 700 }}>{latestMonth.month}</span>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', marginLeft: '8px', fontWeight: 500 }}>(Mes Actual / Principal)</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteMonth(latestMonth.month);
                  }}
                  style={{ background: 'transparent', border: 'none', color: 'var(--danger)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px', transition: 'opacity 0.2s' }}
                  title="Eliminar este periodo contable por completo"
                >
                  <Trash2 size={18} />
                </button>
                <span className={`badge ${isNegative ? 'danger' : 'success'}`} style={{ fontSize: '12px', padding: '6px 12px' }}>
                  {isNegative ? 'Deficit' : 'Superávit'}
                </span>
              </div>
            </div>

            <div className="main-month-card-cols">
              {/* Columna de Ingresos */}
              <div className="main-month-col">
                <div className="main-month-col-title" style={{ color: 'var(--success)' }}>Ingresos</div>
                <div className="main-month-row">
                  <span style={{ color: 'var(--text-secondary)' }}>Ingresos Fijos</span>
                  <strong>{formatMoney(ingresosFijos)}</strong>
                </div>
                <div className="main-month-row">
                  <span style={{ color: 'var(--text-secondary)' }}>Ingresos Variables</span>
                  <strong>{formatMoney(ingresosVariables)}</strong>
                </div>
                <div className="main-month-total-row">
                  <span>Ingresos Totales</span>
                  <span className="num-positive" style={{ fontSize: '16px' }}>{formatMoney(latestMonth.ingresos)}</span>
                </div>
              </div>

              {/* Columna de Egresos */}
              <div className="main-month-col">
                <div className="main-month-col-title" style={{ color: 'var(--danger)' }}>Egresos</div>
                <div className="main-month-row">
                  <span style={{ color: 'var(--text-secondary)' }}>Egresos Fijos</span>
                  <strong>{formatMoney(egresosFijos)}</strong>
                </div>
                <div className="main-month-row">
                  <span style={{ color: 'var(--text-secondary)' }}>Egresos Variables</span>
                  <strong>{formatMoney(egresosVariables)}</strong>
                </div>
                <div className="main-month-total-row">
                  <span>Egresos Totales</span>
                  <span className="num-negative" style={{ fontSize: '16px' }}>{formatMoney(latestMonth.egresos)}</span>
                </div>
              </div>
            </div>

            <div className="main-month-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
              <div>
                <span style={{ fontSize: '14px', color: 'var(--text-secondary)', marginRight: '8px' }}>Balance del Mes:</span>
                <strong style={{ fontSize: '20px' }} className={isNegative ? "num-negative" : "num-positive"}>
                  {isNegative ? '' : '+'}{formatMoney(latestMonth.balance)}
                </strong>
              </div>
              <button 
                onClick={() => { setSelectedMonthDetail(latestMonth.month); setActivePanel("ingresos_fijos"); }}
                style={{ 
                  background: 'var(--accent)', 
                  border: 'none', 
                  color: 'white', 
                  padding: '10px 20px', 
                  borderRadius: '8px', 
                  fontWeight: 600, 
                  cursor: 'pointer',
                  fontSize: '13px',
                  boxShadow: 'var(--shadow-sm)',
                  transition: 'background 0.2s'
                }}
              >
                Ver desglose / Editar transacciones
              </button>
            </div>
          </div>
        );
      })()}

      {/* Otros Meses */}
      {otherMonths.length > 0 && (
        <>
          <h4 className="historical-months-header">
            <Calendar size={18} color="var(--text-secondary)" />
            Otros Meses del Trimestre
          </h4>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
            {otherMonths.map(item => {
              const isNegative = item.balance < 0;
              return (
                <div 
                  key={item.month} 
                  className="card" 
                  onClick={() => { setSelectedMonthDetail(item.month); setActivePanel("ingresos_fijos"); }}
                  style={{ 
                    cursor: 'pointer', 
                    borderLeft: `4px solid ${isNegative ? 'var(--danger)' : 'var(--success)'}`,
                    padding: '24px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Calendar size={18} color="var(--text-secondary)" />
                      <span style={{ fontSize: '18px', fontWeight: 600 }}>{item.month}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteMonth(item.month);
                        }}
                        style={{ background: 'transparent', border: 'none', color: 'var(--danger)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '2px', transition: 'opacity 0.2s' }}
                        title="Eliminar este periodo contable por completo"
                      >
                        <Trash2 size={14} />
                      </button>
                      <span className={`badge ${isNegative ? 'danger' : 'success'}`}>
                        {isNegative ? 'Deficit' : 'Superávit'}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Ingresos totales</span>
                      <strong className="num-positive">{formatMoney(item.ingresos)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Egresos totales</span>
                      <strong className="num-negative">{formatMoney(item.egresos)}</strong>
                    </div>
                    <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '15px' }}>
                      <strong>Balance del Mes</strong>
                      <strong className={isNegative ? "num-negative" : "num-positive"}>
                        {isNegative ? '' : '+'}{formatMoney(item.balance)}
                      </strong>
                    </div>
                  </div>

                  <div style={{ 
                    textAlign: 'center', 
                    fontSize: '12px', 
                    color: 'var(--accent)', 
                    fontWeight: 500,
                    padding: '6px',
                    borderRadius: '6px',
                    background: 'var(--bg-primary)'
                  }}>
                    Ver desglose / Editar transacciones
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Modal / Sheet de Detalle de Mes (DIRECT CRUD & Reminders) */}
      {selectedMonthDetail && currentDetails && currentMonthFlow && (
        <div className="modal-overlay" onClick={() => setSelectedMonthDetail(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '1750px', width: '99%', maxHeight: '98vh', display: 'flex', flexDirection: 'column', padding: '0 36px 24px 36px', borderRadius: '16px', overflowY: 'auto' }}>
            <button className="close-btn" onClick={() => setSelectedMonthDetail(null)}>
              <X size={18} />
            </button>
            
            <div style={{ marginBottom: '20px', marginTop: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Calendar size={26} color="var(--accent)" />
                <h3 style={{ fontSize: '26px', fontWeight: 700 }}>Desglose Operacional — {selectedMonthDetail}</h3>
              </div>
              <p className="subtitle" style={{ marginTop: '6px', fontSize: '15px' }}>
                Registra, edita o elimina movimientos mensuales. Tilda los cheques correspondientes para marcar ingresos recibidos o egresos pagados.
              </p>
            </div>

            {/* Quick Balance Header inside Modal */}
            <div className="modal-balance-grid" style={{ marginBottom: '20px', gap: '12px' }}>
              {/* Row 1: Planned Totals */}
              <div style={{ padding: '8px 12px', background: 'var(--bg-primary)', borderRadius: '8px', textAlign: 'center', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--text-secondary)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Ingresos Totales (Mes)</span>
                <strong style={{ fontSize: '15px', color: 'var(--success)', display: 'block', marginTop: '2px' }}>{formatMoney(totalIngresosMes)}</strong>
              </div>
              <div style={{ padding: '8px 12px', background: 'var(--bg-primary)', borderRadius: '8px', textAlign: 'center', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--text-secondary)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Egresos Totales (Mes)</span>
                <strong style={{ fontSize: '15px', color: 'var(--danger)', display: 'block', marginTop: '2px' }}>{formatMoney(totalEgresosMes)}</strong>
              </div>
              <div style={{ padding: '8px 12px', background: 'var(--bg-primary)', borderRadius: '8px', textAlign: 'center', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--text-secondary)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Balance Neto Proyectado</span>
                <strong style={{ fontSize: '15px', display: 'block', marginTop: '2px' }} className={balanceNetoMes >= 0 ? "num-positive" : "num-negative"}>
                  {balanceNetoMes >= 0 ? '+' : ''}{formatMoney(balanceNetoMes)}
                </strong>
              </div>

              {/* Row 2: Actual / Paid to Date Totals */}
              <div style={{ padding: '8px 12px', background: 'rgba(52, 199, 89, 0.04)', border: '1px solid rgba(52, 199, 89, 0.10)', borderRadius: '8px', textAlign: 'center' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--success)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Ingresos Recibidos (a la fecha)</span>
                <strong style={{ fontSize: '15px', color: 'var(--success)', display: 'block', marginTop: '2px' }}>{formatMoney(ingresosRecibidos)}</strong>
              </div>
              <div style={{ padding: '8px 12px', background: 'rgba(255, 59, 48, 0.04)', border: '1px solid rgba(255, 59, 48, 0.10)', borderRadius: '8px', textAlign: 'center' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--danger)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Egresos Pagados (a la fecha)</span>
                <strong style={{ fontSize: '15px', color: 'var(--danger)', display: 'block', marginTop: '2px' }}>{formatMoney(egresosPagados)}</strong>
              </div>
              <div style={{ 
                padding: '8px 12px', 
                background: balanceCajaActual >= 0 ? 'rgba(52, 199, 89, 0.04)' : 'rgba(255, 59, 48, 0.04)', 
                border: balanceCajaActual >= 0 ? '1px solid rgba(52, 199, 89, 0.10)' : '1px solid rgba(255, 59, 48, 0.10)', 
                borderRadius: '8px', 
                textAlign: 'center' 
              }}>
                <span style={{ fontSize: '10.5px', color: 'var(--text-primary)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Caja Real a la fecha</span>
                <strong style={{ fontSize: '15px', display: 'block', marginTop: '2px' }} className={balanceCajaActual >= 0 ? "num-positive" : "num-negative"}>
                  {balanceCajaActual >= 0 ? '+' : ''}{formatMoney(balanceCajaActual)}
                </strong>
              </div>

              {/* Row 3: Pending Totals */}
              <div style={{ padding: '8px 12px', background: 'rgba(10, 132, 255, 0.04)', border: '1px solid rgba(10, 132, 255, 0.10)', borderRadius: '8px', textAlign: 'center' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--accent)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Ingresos por Recibir (Pendiente)</span>
                <strong style={{ fontSize: '15px', color: 'var(--accent)', display: 'block', marginTop: '2px' }}>{formatMoney(ingresosPorRecibir)}</strong>
              </div>
              <div style={{ padding: '8px 12px', background: 'rgba(255, 149, 0, 0.04)', border: '1px solid rgba(255, 149, 0, 0.10)', borderRadius: '8px', textAlign: 'center' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--warning)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Egresos por Pagar (Pendiente)</span>
                <strong style={{ fontSize: '15px', color: 'var(--warning)', display: 'block', marginTop: '2px' }}>{formatMoney(egresosPorPagar)}</strong>
              </div>
              <div style={{ 
                padding: '8px 12px', 
                background: balancePendiente >= 0 ? 'rgba(52, 199, 89, 0.04)' : 'rgba(255, 59, 48, 0.04)', 
                border: balancePendiente >= 0 ? '1px solid rgba(52, 199, 89, 0.10)' : '1px solid rgba(255, 59, 48, 0.10)', 
                borderRadius: '8px', 
                textAlign: 'center' 
              }}>
                <span style={{ fontSize: '10.5px', color: 'var(--text-primary)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Balance de Pendientes</span>
                <strong style={{ fontSize: '15px', display: 'block', marginTop: '2px' }} className={balancePendiente >= 0 ? "num-positive" : "num-negative"}>
                  {balancePendiente >= 0 ? '+' : ''}{formatMoney(balancePendiente)}
                </strong>
              </div>
            </div>

            {/* Unified Filter & Search Panel */}
            <div style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: '12px',
              padding: '12px 16px',
              marginBottom: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                {/* Search Input */}
                <div style={{ position: 'relative', flex: 1, minWidth: '200px' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center' }}>
                    <Search size={16} />
                  </span>
                  <input
                    type="text"
                    placeholder="Filtrar por concepto (subirá al inicio)..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    style={{
                      width: '100%',
                      background: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-primary)',
                      padding: '10px 12px 10px 36px',
                      borderRadius: '8px',
                      fontSize: '13px',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  {searchQuery && (
                    <span 
                      onClick={() => setSearchQuery("")}
                      style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                      <X size={14} />
                    </span>
                  )}
                </div>

                {/* Context Filter Buttons */}
                <div style={{ display: 'flex', background: 'var(--bg-primary)', padding: '4px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <button
                    onClick={() => setSelectedContextFilter(null)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: 'none',
                      background: selectedContextFilter === null ? 'var(--accent)' : 'transparent',
                      color: selectedContextFilter === null ? '#ffffff' : 'var(--text-secondary)',
                      transition: 'all 0.15s'
                    }}
                  >
                    Todos
                  </button>
                  <button
                    onClick={() => setSelectedContextFilter('empresa')}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: 'none',
                      background: selectedContextFilter === 'empresa' ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                      color: selectedContextFilter === 'empresa' ? '#38bdf8' : 'var(--text-secondary)',
                      transition: 'all 0.15s',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <Briefcase size={13} /> Negocio
                  </button>
                  <button
                    onClick={() => setSelectedContextFilter('personal')}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: 'none',
                      background: selectedContextFilter === 'personal' ? 'rgba(251, 113, 133, 0.2)' : 'transparent',
                      color: selectedContextFilter === 'personal' ? '#fb7185' : 'var(--text-secondary)',
                      transition: 'all 0.15s',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <Home size={13} /> Personal
                  </button>
                </div>
              </div>

              {/* Category Filter Chips Row */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', paddingTop: '8px', borderTop: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 700, marginRight: '4px', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                  Categorías:
                </span>
                {activeCategories.length === 0 ? (
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                    Sin categorías en este mes
                  </span>
                ) : (
                  <>
                    <div
                      onClick={() => setSelectedCategoryFilter(null)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '12px',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        background: selectedCategoryFilter === null ? 'var(--accent)' : 'var(--bg-primary)',
                        color: selectedCategoryFilter === null ? '#ffffff' : 'var(--text-primary)',
                        border: '1px solid var(--border-color)',
                        transition: 'all 0.15s',
                        userSelect: 'none'
                      }}
                    >
                      Todas
                    </div>
                    {activeCategories.map(catKey => {
                      const isMatchedIncome = INCOME_CATEGORIES.find(c => c.value === catKey);
                      const isMatchedExpense = EXPENSE_CATEGORIES.find(c => c.value === catKey);
                      const matched = isMatchedIncome || isMatchedExpense;
                      if (!matched) return null;
                      const IconComponent = matched.icon;
                      const isActive = selectedCategoryFilter === catKey;
                      
                      return (
                        <div
                          key={catKey}
                          onClick={() => setSelectedCategoryFilter(isActive ? null : catKey)}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '12px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            background: isActive ? 'var(--accent)' : 'var(--bg-primary)',
                            color: isActive ? '#ffffff' : 'var(--text-primary)',
                            border: '1px solid var(--border-color)',
                            transition: 'all 0.15s',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            userSelect: 'none'
                          }}
                        >
                          <IconComponent size={11} style={{ color: isActive ? '#ffffff' : 'var(--text-secondary)' }} />
                          <span>{matched.label.split(' / ')[0]}</span>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </div>

            {/* Collapsible Category Breakdown Summary */}
            <div style={{
              marginBottom: '20px',
              background: 'var(--bg-secondary)',
              padding: '14px 18px',
              borderRadius: '12px',
              border: '1px solid var(--border-color)',
              transition: 'all 0.25s ease-in-out'
            }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                  userSelect: 'none'
                }}
                onClick={() => setShowCategoryBreakdown(!showCategoryBreakdown)}
              >
                <h4 style={{ fontSize: '14.5px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                  <BarChart3 size={16} style={{ color: 'var(--accent)' }} /> Resumen de Saldos por Categoría ({selectedMonthDetail})
                </h4>
                <span style={{ fontSize: '13px', color: 'var(--accent)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  {showCategoryBreakdown ? 'Ocultar detalles' : 'Mostrar desglose'}
                </span>
              </div>
              
              {showCategoryBreakdown && (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '24px',
                  marginTop: '14px',
                  borderTop: '1px solid var(--border-color)',
                  paddingTop: '14px'
                }}>
                  {/* Incomes Column */}
                  <div>
                    <h5 style={{ fontSize: '12px', color: 'var(--success)', fontWeight: 700, marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.5px', margin: '0 0 10px 0' }}>
                      Ingresos por Categoría
                    </h5>
                    {Object.keys(categoryBreakdown.ingresos).length === 0 ? (
                      <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: 0 }}>No hay ingresos registrados en este mes.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {Object.entries(categoryBreakdown.ingresos).map(([catKey, total]) => {
                          const matched = INCOME_CATEGORIES.find(c => c.value === catKey);
                          const label = matched ? matched.label : catKey === 'otros' ? 'Otros Ingresos' : catKey;
                          const IconComponent = matched ? matched.icon : Sparkles;
                          return (
                            <div key={catKey} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 10px', background: 'var(--bg-primary)', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                              <span style={{ fontSize: '13px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <IconComponent size={13} style={{ color: 'var(--success)', opacity: 0.8 }} />
                                {label}
                              </span>
                              <strong style={{ fontSize: '13px', color: 'var(--success)' }}>{formatCLP(total)}</strong>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Expenses Column */}
                  <div>
                    <h5 style={{ fontSize: '12px', color: 'var(--danger)', fontWeight: 700, marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.5px', margin: '0 0 10px 0' }}>
                      Egresos por Categoría
                    </h5>
                    {Object.keys(categoryBreakdown.egresos).length === 0 ? (
                      <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: 0 }}>No hay egresos registrados en este mes.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {Object.entries(categoryBreakdown.egresos).map(([catKey, total]) => {
                          const matched = EXPENSE_CATEGORIES.find(c => c.value === catKey);
                          const label = matched ? matched.label : catKey === 'otros' ? 'Otros Egresos' : catKey;
                          const IconComponent = matched ? matched.icon : Sparkles;
                          return (
                            <div key={catKey} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 10px', background: 'var(--bg-primary)', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                              <span style={{ fontSize: '13px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <IconComponent size={13} style={{ color: 'var(--danger)', opacity: 0.8 }} />
                                {label}
                              </span>
                              <strong style={{ fontSize: '13px', color: 'var(--danger)' }}>{formatCLP(total)}</strong>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Always-Open Balanced Grid with Intuitive Internal Scroll */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '10px' }}>
              {/* Row 1: Fijos */}
              <div className="flow-panels-grid">
                {renderFlowPanel("ingresos_fijos", "Ingresos Fijos", "Flujos recurrentes mensuales", ingresosFijos, "ingresos", false, totalIngresosFijos, "num-positive")}
                {renderFlowPanel("egresos_fijos", "Egresos Fijos", "Costos y compromisos recurrentes", egresosFijos, "egresos", false, totalEgresosFijos, "num-negative")}
              </div>

              {/* Row 2: Variables */}
              <div className="flow-panels-grid">
                {renderFlowPanel("ingresos_variables", "Ingresos Variables", "Cobros puntuales o extras del mes", ingresosVariables, "ingresos", true, totalIngresosVariables, "num-positive")}
                {renderFlowPanel("egresos_variables", "Egresos Variables", "Gastos puntuales y boletas del mes", egresosVariables, "egresos", true, totalEgresosVariables, "num-negative")}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Add/Edit Sub-Modal */}
      {transModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 1100 }} onClick={() => setTransModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '400px' }}>
            <button className="close-btn" onClick={() => setTransModalOpen(false)}>
              <X size={16} />
            </button>

            <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '20px' }}>
              {transModalMode === "add" ? "Agregar" : "Editar"} {transModalType === "ingresos" ? "Ingreso" : "Egreso"}
            </h3>

            <form onSubmit={handleTransSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500 }}>Detalle / Nombre</label>
                <input
                  type="text"
                  placeholder="Ej: Honorarios o Freelance"
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  required
                  style={{
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    outline: 'none'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500 }}>Monto ($)</label>
                <input
                  type="number"
                  placeholder="Ej: 350000"
                  value={formValue}
                  onChange={e => setFormValue(e.target.value)}
                  required
                  min="0"
                  style={{
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    outline: 'none'
                  }}
                />
              </div>
 
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', position: 'relative' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500 }}>Categoría</label>
                
                {/* Custom Select Trigger */}
                <div
                  onClick={() => setCategoryDropdownOpen(!categoryDropdownOpen)}
                  style={{
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    color: formCategory ? 'var(--text-primary)' : 'var(--text-secondary)',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    userSelect: 'none',
                    height: '42px',
                    boxSizing: 'border-box'
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    {(() => {
                      const matchedCat = (transModalType === 'ingresos' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).find(c => c.value === formCategory);
                      const SelectedIcon = matchedCat ? matchedCat.icon : Sparkles;
                      const selectedLabel = matchedCat ? matchedCat.label : "-- Sin Categoría --";
                      return (
                        <>
                          <SelectedIcon size={16} style={{ color: matchedCat ? 'var(--accent)' : 'var(--text-secondary)', opacity: matchedCat ? 1 : 0.5 }} />
                          <span>{selectedLabel}</span>
                        </>
                      );
                    })()}
                  </span>
                  <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                    {categoryDropdownOpen ? '▲' : '▼'}
                  </span>
                </div>

                {/* Custom Select Options List */}
                {categoryDropdownOpen && (
                  <>
                    <div 
                      onClick={() => setCategoryDropdownOpen(false)} 
                      style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999 }}
                    />
                    <div style={{
                      position: 'absolute',
                      top: 'calc(100% + 4px)',
                      left: 0,
                      right: 0,
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      boxShadow: 'var(--shadow-lg)',
                      zIndex: 1000,
                      maxHeight: '220px',
                      overflowY: 'auto',
                      padding: '4px 0'
                    }}>
                      <div
                        onClick={() => {
                          setFormCategory("");
                          setCategoryDropdownOpen(false);
                        }}
                        style={{
                          padding: '10px 14px',
                          fontSize: '14px',
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          background: formCategory === "" ? 'rgba(10, 132, 255, 0.08)' : 'transparent',
                          transition: 'background 0.15s'
                        }}
                      >
                        <Sparkles size={16} style={{ color: 'var(--text-secondary)', opacity: 0.5 }} />
                        <span style={{ color: 'var(--text-secondary)' }}>-- Sin Categoría --</span>
                      </div>
                      
                      {(transModalType === 'ingresos' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map(cat => {
                        const IconComponent = cat.icon;
                        return (
                          <div
                            key={cat.value}
                            onClick={() => {
                              setFormCategory(cat.value);
                              setCategoryDropdownOpen(false);
                            }}
                            style={{
                              padding: '10px 14px',
                              fontSize: '14px',
                              color: 'var(--text-primary)',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              background: formCategory === cat.value ? 'rgba(10, 132, 255, 0.08)' : 'transparent',
                              transition: 'background 0.15s'
                            }}
                          >
                            <IconComponent size={16} style={{ color: formCategory === cat.value ? 'var(--accent)' : 'var(--text-secondary)' }} />
                            <span>{cat.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500 }}>Tipo de Movimiento</label>
                <div style={{ display: 'flex', gap: '16px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="trans_type"
                      checked={formIsVariable}
                      onChange={() => setFormIsVariable(true)}
                    />
                    Variable / Imprevisto
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="trans_type"
                      checked={!formIsVariable}
                      onChange={() => setFormIsVariable(false)}
                    />
                    Fijo / Recurrente
                  </label>
                </div>
              </div>

              {/* Context Selector inside FlujoMensual Transaction Add/Edit Modal */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500 }}>Destino Financiero</label>
                <div style={{ display: 'flex', gap: '12px', background: 'rgba(0,0,0,0.1)', padding: '4px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <label style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    fontSize: '12.5px',
                    padding: '6px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    background: formContext === 'empresa' ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
                    color: formContext === 'empresa' ? '#38bdf8' : 'var(--text-secondary)',
                    fontWeight: 600,
                    transition: 'all 0.2s'
                  }}>
                    <input
                      type="radio"
                      name="trans_context"
                      checked={formContext === 'empresa'}
                      onChange={() => setFormContext('empresa')}
                      style={{ display: 'none' }}
                    />
                    <Briefcase size={14} style={{ marginRight: '4px' }} /> Negocio
                  </label>
                  <label style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    fontSize: '12.5px',
                    padding: '6px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    background: formContext === 'personal' ? 'rgba(251, 113, 133, 0.15)' : 'transparent',
                    color: formContext === 'personal' ? '#fb7185' : 'var(--text-secondary)',
                    fontWeight: 600,
                    transition: 'all 0.2s'
                  }}>
                    <input
                      type="radio"
                      name="trans_context"
                      checked={formContext === 'personal'}
                      onChange={() => setFormContext('personal')}
                      style={{ display: 'none' }}
                    />
                    <Home size={14} style={{ marginRight: '4px' }} /> Personal
                  </label>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500 }}>Fecha Pactada de Pago/Cobro</label>
                <input
                  type="date"
                  value={formDueDate}
                  onChange={e => setFormDueDate(e.target.value)}
                  style={{
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    outline: 'none',
                    fontFamily: 'inherit'
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  id="form_paid"
                  checked={formPaid}
                  onChange={e => setFormPaid(e.target.checked)}
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
                <label htmlFor="form_paid" style={{ fontSize: '13.5px', color: 'var(--text-primary)', cursor: 'pointer' }}>
                  ¿Ya está cobrado/pagado?
                </label>
              </div>

              {/* Email Reminder Activation & Setup */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                <input
                  type="checkbox"
                  id="form_reminder_enabled"
                  checked={formReminderEnabled}
                  onChange={e => setFormReminderEnabled(e.target.checked)}
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
                <label htmlFor="form_reminder_enabled" style={{ fontSize: '13.5px', color: 'var(--text-primary)', cursor: 'pointer' }}>
                  Activar recordatorio por correo
                </label>
              </div>

              {formReminderEnabled && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '10px', background: 'var(--bg-primary)', borderRadius: '8px', border: '1px solid var(--border-color)', marginTop: '4px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 500 }}>Correo de destino</label>
                    <input
                      type="email"
                      placeholder="nombre@ejemplo.com"
                      value={formReminderEmail}
                      onChange={e => setFormReminderEmail(e.target.value)}
                      required={formReminderEnabled}
                      style={{
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-primary)',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        fontSize: '13px',
                        outline: 'none'
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 500 }}>Cuándo notificar</label>
                    <select
                      value={formReminderTime}
                      onChange={e => setFormReminderTime(e.target.value)}
                      style={{
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-primary)',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        fontSize: '13px',
                        outline: 'none',
                        cursor: 'pointer'
                      }}
                    >
                      <option value="tomorrow">Mañana</option>
                      <option value="same_day">El mismo día del vencimiento</option>
                      <option value="1_day_before">1 día antes</option>
                      <option value="3_days_before">3 días antes</option>
                      <option value="5_days_before">5 días antes</option>
                    </select>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={() => setTransModalOpen(false)}
                  style={{ flex: 1, background: 'var(--border-color)', border: 'none', color: 'var(--text-primary)', padding: '10px', borderRadius: '8px', cursor: 'pointer', fontSize: '14px', fontWeight: 500 }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{ flex: 1, background: 'var(--accent)', border: 'none', color: 'white', padding: '10px', borderRadius: '8px', cursor: 'pointer', fontSize: '14px', fontWeight: 500 }}
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          SII DOCUMENT VISOR OVERLAY (TAX COMPLIANCE)
         ========================================== */}
      {viewReceiptUrl && (
        <div 
          className="modal-overlay" 
          style={{ zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setViewReceiptUrl("")}
        >
          <div 
            className="modal-content" 
            onClick={e => e.stopPropagation()} 
            style={{ 
              maxWidth: '640px', 
              width: '90%', 
              background: 'var(--bg-secondary, #1e293b)', 
              borderRadius: '20px', 
              padding: '24px', 
              position: 'relative',
              boxShadow: 'var(--shadow-lg)',
              border: '1px solid rgba(255, 255, 255, 0.1)'
            }}
          >
            <button 
              className="close-btn" 
              onClick={() => setViewReceiptUrl("")}
              style={{ top: '16px', right: '16px' }}
            >
              <X size={16} />
            </button>

            <div style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Paperclip size={18} color="var(--success)" />
              <h3 style={{ fontSize: '18px', fontWeight: 600, margin: 0 }}>Visor de Respaldo Tributario (SII)</h3>
            </div>

            <p className="subtitle" style={{ marginBottom: '16px', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
              Documento digital asociado a: <strong>{viewReceiptName}</strong>. Este archivo sirve como comprobante ante fiscalizaciones del Servicio de Impuestos Internos.
            </p>

            {/* Document Frame / Container */}
            <div style={{ 
              width: '100%', 
              height: '380px', 
              backgroundColor: 'rgba(0, 0, 0, 0.2)', 
              borderRadius: '12px', 
              border: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              position: 'relative'
            }}>
              {viewReceiptUrl.startsWith("data:") || viewReceiptUrl.startsWith("blob:") || (viewReceiptUrl.startsWith("/api/files/") && !viewReceiptUrl.toLowerCase().endsWith(".pdf")) ? (
                <img 
                  src={viewReceiptUrl} 
                  alt={viewReceiptName} 
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                />
              ) : (
                /* Fallback if it is a mock string URL or PDF path */
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', color: 'var(--text-secondary)', textAlign: 'center', padding: '40px' }}>
                  <FileText size={48} color="var(--text-tertiary)" />
                  <span style={{ fontSize: '13px', fontWeight: 500 }}>Respaldo Tributario Digital Encriptado</span>
                  <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', maxWidth: '320px' }}>Archivo oficial respaldado de forma privada en Cloudflare R2 para auditorías del SII.</span>
                  <a 
                    href={viewReceiptUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    style={{
                      background: 'var(--accent)',
                      color: 'white',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      marginTop: '8px',
                      textDecoration: 'none'
                    }}
                  >
                    Ver archivo original
                  </a>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyItems: 'flex-end', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button 
                onClick={() => setViewReceiptUrl("")}
                style={{ 
                  background: 'var(--border-color)', 
                  border: 'none', 
                  color: 'var(--text-primary)', 
                  padding: '8px 16px', 
                  borderRadius: '8px', 
                  fontSize: '12px', 
                  fontWeight: 600, 
                  cursor: 'pointer' 
                }}
              >
                Cerrar Visor
              </button>
            </div>

          </div>
        </div>
      )}

      {addMonthModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 1200 }} onClick={() => setAddMonthModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '400px', padding: '24px' }}>
            <button className="close-btn" onClick={() => setAddMonthModalOpen(false)}>
              <X size={16} />
            </button>

            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px' }}>Agregar Periodo Contable</h3>

            <form onSubmit={handleAddMonthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', gap: '12px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                  <label style={{ fontSize: '11.5px', color: 'var(--text-secondary)', fontWeight: 600 }}>Mes</label>
                  <select
                    value={newMonthSelect}
                    onChange={e => setNewMonthSelect(e.target.value)}
                    style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', padding: '8px 12px', borderRadius: '8px', fontSize: '13px', outline: 'none', cursor: 'pointer', width: '100%' }}
                  >
                    <option value="Ene">Enero</option>
                    <option value="Feb">Febrero</option>
                    <option value="Mar">Marzo</option>
                    <option value="Abr">Abril</option>
                    <option value="May">Mayo</option>
                    <option value="Jun">Junio</option>
                    <option value="Jul">Julio</option>
                    <option value="Ago">Agosto</option>
                    <option value="Sep">Septiembre</option>
                    <option value="Oct">Octubre</option>
                    <option value="Nov">Noviembre</option>
                    <option value="Dic">Diciembre</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                  <label style={{ fontSize: '11.5px', color: 'var(--text-secondary)', fontWeight: 600 }}>Año</label>
                  <select
                    value={newYearSelect}
                    onChange={e => setNewYearSelect(Number(e.target.value))}
                    style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', padding: '8px 12px', borderRadius: '8px', fontSize: '13px', outline: 'none', cursor: 'pointer', width: '100%' }}
                  >
                    {[2025, 2026, 2027, 2028, 2029, 2030].map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                padding: '12px',
                fontSize: '12.5px',
                color: 'var(--text-secondary)',
                lineHeight: '1.5'
              }}>
                ℹ️ Se copiarán automáticamente los ingresos y egresos fijos del mes anterior. Todos llegarán con estado <strong>No pagado</strong>.
              </div>

              <button
                type="submit"
                style={{
                  background: 'var(--accent)',
                  color: 'white',
                  border: 'none',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  marginTop: '6px',
                  transition: 'background 0.2s'
                }}
              >
                Agregar Mes
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

function FlowCategoryPanel({
  title,
  subtitle,
  itemCount,
  paidCount,
  isExpense,
  totalLabel,
  badgeColorClass,
  onAdd,
  isEmpty,
  emptyMessage,
  children,
}) {
  const scrollerRef = useRef(null);
  const [scrollState, setScrollState] = useState({
    hasOverflow: false,
    canScrollUp: false,
    canScrollDown: false,
  });

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const hasOverflow = el.scrollHeight > el.clientHeight + 4;
    const canScrollUp = el.scrollTop > 4;
    const canScrollDown = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    setScrollState((prev) =>
      prev.hasOverflow === hasOverflow &&
      prev.canScrollUp === canScrollUp &&
      prev.canScrollDown === canScrollDown
        ? prev
        : { hasOverflow, canScrollUp, canScrollDown },
    );
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = scrollerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => updateScrollState());
    observer.observe(el);
    return () => observer.disconnect();
  }, [itemCount, updateScrollState]);

  const progressPct = itemCount > 0 ? Math.round((paidCount / itemCount) * 100) : 0;
  const statusVerb = isExpense ? "pagados" : "cobrados";

  const handleScrollButton = () => {
    const el = scrollerRef.current;
    if (!el) return;
    if (scrollState.canScrollDown) {
      el.scrollBy({ top: 190, behavior: "smooth" });
    } else {
      el.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <section
      className={`flow-panel-card ${isExpense ? "flow-panel-expense" : "flow-panel-income"}`}
      aria-label={title}
    >
      <div className="flow-panel-header">
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <h4 style={{ fontSize: "16.5px", fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>
              {title}
            </h4>
            <span
              style={{
                fontSize: "11.5px",
                fontWeight: 700,
                color: "var(--text-primary)",
                backgroundColor: "var(--border-color)",
                padding: "2px 8px",
                borderRadius: "999px",
              }}
            >
              {itemCount}
            </span>
            {itemCount > 0 && (
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  color: paidCount === itemCount ? "var(--success)" : "var(--text-secondary)",
                  backgroundColor:
                    paidCount === itemCount ? "rgba(52, 199, 89, 0.12)" : "var(--bg-primary)",
                  border: "1px solid var(--border-color)",
                  padding: "2px 8px",
                  borderRadius: "999px",
                }}
              >
                {paidCount}/{itemCount} {statusVerb}
              </span>
            )}
          </div>
          <p style={{ fontSize: "12px", color: "var(--text-secondary)", margin: "3px 0 0 0" }}>
            {subtitle}
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "14px", marginLeft: "auto" }}>
          <div style={{ textAlign: "right" }}>
            <span style={{ fontSize: "11px", color: "var(--text-secondary)", display: "block" }}>
              Total Est.
            </span>
            <strong
              style={{ fontSize: "17px", fontVariantNumeric: "tabular-nums" }}
              className={badgeColorClass}
            >
              {totalLabel}
            </strong>
          </div>
          <button
            type="button"
            onClick={onAdd}
            style={{
              background: "var(--accent-light)",
              border: "none",
              color: "var(--accent)",
              padding: "7px 13px",
              borderRadius: "8px",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <Plus size={14} /> Agregar
          </button>
        </div>
      </div>

      {itemCount > 0 && (
        <div className="flow-panel-progress-track" aria-hidden="true">
          <div
            className="flow-panel-progress-fill"
            style={{
              width: `${progressPct}%`,
              background: isExpense ? "var(--danger)" : "var(--success)",
            }}
          />
        </div>
      )}

      {isEmpty ? (
        <div
          style={{
            flex: 1,
            minHeight: "140px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px 16px",
            textAlign: "center",
            gap: "10px",
          }}
        >
          <p style={{ margin: 0, fontSize: "13px", color: "var(--text-secondary)" }}>
            {emptyMessage}
          </p>
          <button
            type="button"
            onClick={onAdd}
            style={{
              background: "transparent",
              border: "1px dashed var(--border-color)",
              color: "var(--accent)",
              padding: "6px 14px",
              borderRadius: "8px",
              fontSize: "12.5px",
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <Plus size={13} /> Agregar primer ítem
          </button>
        </div>
      ) : (
        <>
          <div
            ref={scrollerRef}
            tabIndex={0}
            role="region"
            aria-label={`Lista de ${title}`}
            onScroll={updateScrollState}
            className={`flow-panel-scroller${scrollState.canScrollUp ? " has-scroll-top" : ""}${
              scrollState.canScrollDown ? " has-scroll-bottom" : ""
            }`}
          >
            {children}
          </div>

          {scrollState.hasOverflow && (
            <div className="flow-scroll-footer">
              <span>
                {scrollState.canScrollDown
                  ? `${itemCount} ítems · desliza para ver más`
                  : `Mostrando los ${itemCount} ítems`}
              </span>
              <button
                type="button"
                onClick={handleScrollButton}
                className="flow-scroll-hint-btn"
              >
                {scrollState.canScrollDown ? (
                  <>
                    Ver más <ChevronDown size={13} />
                  </>
                ) : (
                  <>
                    Volver arriba <ChevronUp size={13} />
                  </>
                )}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
