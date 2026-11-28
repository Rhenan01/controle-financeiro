"use client"

import { useState, useMemo, useEffect, Fragment } from "react"
import { createPortal } from "react-dom"
import { useFinanceStore } from "../../store/financeStore"
import { 
  Pencil, 
  Trash2, 
  X, 
  CalendarDays, 
  BadgeCheck, 
  ListChecks,
  Clock,
  AlertTriangle,
  Link2,
  ShieldAlert
} from "lucide-react"
import { supabase } from "@/lib/supabase"

type Transaction = {
  id: string
  date: string
  type: "ENTRADA" | "SAÍDA"
  description: string
  value: number
  status: "PAGO" | "PREVISTO"
  payment: string
  card?: string | null
  installment?: string | null
  related_transaction_id?: string | null
  related_transaction_role?: "PRINCIPAL" | "ESTORNO_REEMBOLSO" | null
}

type Filters = {
  type:string[]
  description:string[]
  value:string[]
  status:string[]
  payment:string[]
  card:string[]
  installment:string[]
}

type Props = {
  transactions: Transaction[]
}

export default function TransactionsTable({ transactions }: Props) {

  const deleteTransaction = useFinanceStore((s) => s.deleteTransaction)
  const [filterPosition, setFilterPosition] = useState<{
    top: number
    left: number
    width: number
  } | null>(null)
  const [selected,setSelected] = useState<string[]>([])
  const [sortDirection,setSortDirection] = useState<"asc" | "desc">("asc")
  const [collapsedDays,setCollapsedDays] = useState<Record<string,boolean>>({})
  const [mounted,setMounted] = useState(false)
  const [bulkDate, setBulkDate] = useState("")
  const [bulkStatus, setBulkStatus] = useState<"PAGO" | "PREVISTO" | "">("")
  const [isBulkUpdating, setIsBulkUpdating] = useState(false)
  const [bulkValue, setBulkValue] = useState("")

  const [cards,setCards] = useState<any[]>([])
  const loadTransactions = useFinanceStore((s) => s.loadTransactions)

  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null)
  const [deleteAlsoRelated, setDeleteAlsoRelated] = useState(true)
  const [deleteHasLinked, setDeleteHasLinked] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [bulkDeleteTarget, setBulkDeleteTarget] = useState<{
    ids: string[]
    selectedCount: number
    linkedCount: number
  } | null>(null)
  function getLinkedTransaction(transaction: Transaction) {
    if (transaction.related_transaction_id) {
      return transactions.find((t) => t.id === transaction.related_transaction_id) || null
    }

    return transactions.find((t) => t.related_transaction_id === transaction.id) || null
  }
  async function getUserId() {

    const { data } = await supabase.auth.getUser()

    return data.user?.id

  }
  async function toggleStatus(transaction: Transaction) {

    const newStatus =
      transaction.status === "PAGO"
        ? "PREVISTO"
        : "PAGO"

    const { error } = await supabase
      .from("transactions")
      .update({ status: newStatus })
      .eq("id", transaction.id)

    if (!error) {

      const userId = await getUserId()

      if (userId) {
        await loadTransactions(userId)
      }

    }

  }
  useEffect(()=>{

    async function loadCards(){

      const {data} = await supabase
        .from("cards")
        .select("name,color")

      if(data){
        setCards(data)
      }

    }

    loadCards()

  },[])
  const relatedInfoMap = useMemo(() => {
    const map: Record<string, string> = {}

    transactions.forEach((t) => {
      let related: Transaction | undefined

      if (t.related_transaction_id) {
        related = transactions.find((r) => r.id === t.related_transaction_id)
      } else {
        related = transactions.find((r) => r.related_transaction_id === t.id)
      }

      if (!related) return

      const dataFormatada = formatDate(related.date)
      const valorFormatado = money(related.value)
      const cartaoTexto = related.card ? ` • Cartão: ${related.card}` : ""

      map[t.id] = `${related.description} • ${valorFormatado} • ${dataFormatada}${cartaoTexto}`
    })

    return map
  }, [transactions])
  const cardColorMap = useMemo(()=>{

    const map:any = {}

    cards.forEach(c=>{
      map[c.name] = c.color
    })

    return map

  },[cards])

  const [filters,setFilters] = useState<Filters>({
    type:[],
    description:[],
    value:[],
    status:[],
    payment:[],
    card:[],
    installment:[]
  })

  const [openFilter,setOpenFilter] = useState<string | null>(null)
  const [search,setSearch] = useState("")
  const hasActiveFilters = useMemo(() => {
    return Object.values(filters).some((arr) => arr.length > 0)
  }, [filters])
  useEffect(()=>{
    setMounted(true)
  },[])
  const filteredData = useMemo(()=>{

    return transactions.filter(t=>{

      if(filters.type.length && !filters.type.includes(t.type)) return false
      if(filters.description.length && !filters.description.includes(t.description)) return false
      if(filters.status.length && !filters.status.includes(t.status)) return false
      if(filters.payment.length && !filters.payment.includes(t.payment)) return false

      const card =
        t.card?.trim()
          ? t.card.trim()
          : "(vazio)"

      if (
        filters.card.length &&
        !filters.card.includes(card)
      ) {
        return false
      }

      const inst = t.installment ?? "(vazio)"
      if(filters.installment.length && !filters.installment.includes(inst)) return false

      const value = t.value.toString()
      if(filters.value.length && !filters.value.includes(value)) return false

      return true

    })

  },[transactions,filters])
useEffect(() => {
  const today = new Date().toISOString().slice(0, 10)

  setCollapsedDays((prev: Record<string, boolean>) => {
    const updated: Record<string, boolean> = { ...prev }

    const dateSet: Set<string> = new Set(
      filteredData.map((t: Transaction) => t.date)
    )

    const dates: string[] = Array.from(dateSet)

    dates.forEach((date: string) => {
      if (hasActiveFilters) {
        updated[date] = false
      } else if (updated[date] === undefined) {
        updated[date] = date < today
      }
    })

    return updated
  })
}, [filteredData, hasActiveFilters])

  useEffect(()=>{

    function clear(){
      setFilters({
        type:[],
        description:[],
        value:[],
        status:[],
        payment:[],
        card:[],
        installment:[]
      })
    }

    window.addEventListener("clearTableFilters",clear)

    return ()=>window.removeEventListener("clearTableFilters",clear)

  },[])

  useEffect(() => {

    function close() {
      setOpenFilter(null)
      setSearch("")
      setFilterPosition(null)
    }

    function closeOnScroll(event: Event) {

      const target = event.target

      // Não fecha o filtro quando o scroll
      // acontece dentro do próprio dropdown
      if (target instanceof Element) {
        if (target.closest("[data-filter-dropdown]")) {
          return
        }
      }

      // Fecha apenas quando a página ou
      // outro container externo é rolado
      if (openFilter) {
        close()
      }
    }

    window.addEventListener(
      "click",
      close
    )

    window.addEventListener(
      "scroll",
      closeOnScroll,
      true
    )

    return () => {

      window.removeEventListener(
        "click",
        close
      )

      window.removeEventListener(
        "scroll",
        closeOnScroll,
        true
      )

    }

  }, [openFilter])

  function toggleDay(date:string){

    setCollapsedDays(prev=>({
      ...prev,
      [date]:!prev[date]
    }))

  }



  const sortedTransactions = useMemo(()=>{

    return [...filteredData].sort((a,b)=>{

      if(sortDirection==="asc") return a.date.localeCompare(b.date)

      return b.date.localeCompare(a.date)

    })

  },[filteredData,sortDirection])

  const groupedByDate = useMemo(()=>{

    const map:Record<string,Transaction[]> = {}

    sortedTransactions.forEach(t=>{
      if(!map[t.date]) map[t.date] = []
      map[t.date].push(t)
    })

    return map

  },[sortedTransactions])

  const transactionsWithBalance = useMemo(()=>{

    let balance = 0

    return sortedTransactions.map(t=>{

      if(t.type==="ENTRADA") balance += t.value
      else balance -= t.value

      return {...t,balance}

    })

  },[sortedTransactions])

  const balanceMap = useMemo(()=>{

    const map:Record<string,number> = {}

    transactionsWithBalance.forEach(t=>{
      map[t.id] = t.balance
    })

    return map

  },[transactionsWithBalance])

const selectedTotal = useMemo(()=>{

    return transactions
      .filter(t => selected.includes(t.id))
      .reduce((sum,t)=>sum + t.value,0)

  },[selected,transactions])

  function toggleFilter(key:keyof Filters,value:string){

    setFilters(prev=>{

      const arr = prev[key]

      if(arr.includes(value)){
        return {...prev,[key]:arr.filter(v=>v!==value)}
      }

      return {...prev,[key]:[...arr,value]}

    })

  }

  function toggleSelect(id:string){

    setSelected(prev=>{

      if(prev.includes(id)){
        return prev.filter(i=>i!==id)
      }

      return [...prev,id]

    })

  }

  function toggleSelectAll(){

    if(selected.length===filteredData.length){
      setSelected([])
    }else{
      setSelected(filteredData.map(t=>t.id))
    }

  }
  function clearSelection() {
    setSelected([])
    setBulkDate("")
    setBulkStatus("")
  }
function askDeleteTransaction(transaction: Transaction) {
  const linked = getLinkedTransaction(transaction)

  setDeleteTarget(transaction)
  setDeleteHasLinked(!!linked)
  setDeleteAlsoRelated(!!linked)
  setDeleteModalOpen(true)
}
  async function confirmDeleteTransaction() {
    if (!deleteTarget || isDeleting) return

    setIsDeleting(true)

    try {
      await deleteWithChoice(deleteTarget, deleteAlsoRelated)
      setDeleteModalOpen(false)
      setDeleteTarget(null)
      setDeleteAlsoRelated(true)
    } finally {
      setIsDeleting(false)
    }
  }
  async function deleteWithChoice(transaction: Transaction, deleteLinked: boolean) {
    const linked = getLinkedTransaction(transaction)

    const idsToDelete = deleteLinked && linked
      ? [transaction.id, linked.id]
      : [transaction.id]

    for (const id of idsToDelete) {
      await deleteTransaction(id)
    }

    if (!deleteLinked && linked) {
      if (transaction.related_transaction_role === "PRINCIPAL") {
        await supabase
          .from("transactions")
          .update({
            related_transaction_id: null,
            related_transaction_role: null
          })
          .eq("id", transaction.id)

        await supabase
          .from("transactions")
          .update({
            related_transaction_id: null,
            related_transaction_role: null
          })
          .eq("id", linked.id)
      } else if (transaction.related_transaction_role === "ESTORNO_REEMBOLSO") {
        await supabase
          .from("transactions")
          .update({
            related_transaction_id: null,
            related_transaction_role: null
          })
          .eq("id", linked.id)
      }
    }

    const userId = await getUserId()
    if (userId) {
      await loadTransactions(userId)
    }
  }
  function deleteSelected() {
    if (selected.length === 0 || isBulkUpdating || isDeleting || bulkDeleteTarget) return

    const idsToDelete = new Set<string>()

    transactions.forEach((t) => {
      if (selected.includes(t.id)) {
        idsToDelete.add(t.id)

        if (t.related_transaction_id) {
          idsToDelete.add(t.related_transaction_id)
        }

        const relatedBack = transactions.find(
          (item) => item.related_transaction_id === t.id
        )

        if (relatedBack) {
          idsToDelete.add(relatedBack.id)
        }
      }
    })

    if (idsToDelete.size === 0) return

    const ids = [...idsToDelete]
    const linkedCount = ids.filter(
      (id) => !selected.includes(id)
    ).length

    // Guarda os IDs antes de abrir o modal, sem excluir nada.
    setBulkDeleteTarget({
      ids,
      selectedCount: ids.length - linkedCount,
      linkedCount
    })
  }

  async function confirmBulkDelete() {
    if (!bulkDeleteTarget || isDeleting || isBulkUpdating) return

    setIsDeleting(true)

    try {
      for (const id of bulkDeleteTarget.ids) {
        await deleteTransaction(id)
      }

      setSelected([])
      setBulkDeleteTarget(null)
    } finally {
      setIsDeleting(false)
    }
  }

  async function updateSelectedDate() {
  if (!bulkDate || selected.length === 0 || isBulkUpdating) return

  setIsBulkUpdating(true)

  try {
    const { error } = await supabase
      .from("transactions")
      .update({ date: bulkDate })
      .in("id", selected)

    if (error) {
      console.error("Erro ao atualizar datas:", error)
      alert("Não foi possível atualizar a data dos lançamentos selecionados.")
      return
    }

    const userId = await getUserId()
    if (userId) {
      await loadTransactions(userId)
    }

    setBulkDate("")
  } finally {
    setIsBulkUpdating(false)
  }
}

  async function updateSelectedStatus() {
    if (!bulkStatus || selected.length === 0 || isBulkUpdating) return

    setIsBulkUpdating(true)

    try {
      const { error } = await supabase
        .from("transactions")
        .update({ status: bulkStatus })
        .in("id", selected)

      if (error) {
        console.error("Erro ao atualizar status:", error)
        alert("Não foi possível atualizar o status dos lançamentos selecionados.")
        return
      }

      const userId = await getUserId()
      if (userId) {
        await loadTransactions(userId)
      }

      setBulkStatus("")
    } finally {
      setIsBulkUpdating(false)
    }
  }

  function money(v:number){

    return v.toLocaleString("pt-BR",{
      style:"currency",
      currency:"BRL"
    })

  }
  async function updateSelectedValue() {
    if (!bulkValue || selected.length === 0 || isBulkUpdating) return

    const numericValue = Number(bulkValue.replace(/\D/g, "")) / 100

    setIsBulkUpdating(true)

    try {
      const { error } = await supabase
        .from("transactions")
        .update({ value: numericValue })
        .in("id", selected)

      if (error) {
        console.error("Erro ao atualizar valores:", error)
        alert("Não foi possível atualizar o valor dos lançamentos.")
        return
      }

      const userId = await getUserId()
      if (userId) {
        await loadTransactions(userId)
      }

      setBulkValue("")
    } finally {
      setIsBulkUpdating(false)
    }
  }
  function formatDate(date:string){

    const [y,m,d] = date.split("-")
    return `${d}/${m}/${y}`
  }

  function weekday(date: string) {
    const [y, m, d] = date.split("-").map(Number)

    const dt = new Date(y, m - 1, d)

    const days = ["Dom","Seg","Ter","Qua","Qui","Sex","Sab"]

    return days[dt.getDay()]
  }

  function uniqueValues(key: keyof Filters) {
  const dataRespectingOtherFilters = transactions.filter((t) => {
    if (key !== "type" && filters.type.length && !filters.type.includes(t.type)) return false
    if (key !== "description" && filters.description.length && !filters.description.includes(t.description)) return false
    if (key !== "status" && filters.status.length && !filters.status.includes(t.status)) return false
    if (key !== "payment" && filters.payment.length && !filters.payment.includes(t.payment)) return false

    const card =
      t.card?.trim()
        ? t.card.trim()
        : "(vazio)"

    if (
      key !== "card" &&
      filters.card.length &&
      !filters.card.includes(card)
    ) {
      return false
    }

    const inst = t.installment ?? "(vazio)"
    if (key !== "installment" && filters.installment.length && !filters.installment.includes(inst)) return false

    const value = t.value.toString()
    if (key !== "value" && filters.value.length && !filters.value.includes(value)) return false

    return true
  })

  const values = dataRespectingOtherFilters.map((t) => {
    if (key === "card") {
      return t.card?.trim()
        ? t.card.trim()
        : "(vazio)"
    }
    if (key === "installment") return t.installment ?? "(vazio)"
    if (key === "value") return t.value.toString()

    return (t as any)[key]
  })

  const unique = [...new Set(values)]

return unique.sort((a, b) => {
  if (key === "value") {
    return Number(a) - Number(b)
  }

  if (key === "installment") {
    const [aAtual = "0", aTotal = "0"] = a.split("/")
    const [bAtual = "0", bTotal = "0"] = b.split("/")

    const diffTotal = Number(aTotal) - Number(bTotal)
    if (diffTotal !== 0) return diffTotal

    return Number(aAtual) - Number(bAtual)
  }

  return a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" })
})
}

  function toggleSelectDay(date:string){

    const ids = groupedByDate[date].map(t=>t.id)

    const allSelected = ids.every(id=>selected.includes(id))

    if(allSelected){
      setSelected(prev => prev.filter(id => !ids.includes(id)))
    }else{
      setSelected(prev => [...new Set([...prev,...ids])])
    }

  }

  function FilterDropdown({
    column
  }: {
    column: keyof Filters
  }) {

    const values = uniqueValues(column)

    if (!filterPosition || !mounted) {
      return null
    }

    return createPortal(

      <div
        data-filter-dropdown
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "fixed",
          top: filterPosition.top,
          left: filterPosition.left,
          width: filterPosition.width
        }}
        className="
          z-[100]
          overflow-hidden
          rounded-xl
          border
          border-slate-200
          bg-white
          shadow-2xl
        "
      >

        {/* Busca */}
        {column === "description" && (

          <div className="border-b border-slate-100 p-2">

            <input
              autoFocus
              className="
                w-full
                rounded-lg
                border
                border-slate-200
                bg-slate-50
                px-3
                py-2
                text-xs
                text-slate-700
                outline-none
                transition

                placeholder:text-slate-400

                focus:border-blue-400
                focus:bg-white
                focus:ring-2
                focus:ring-blue-100
              "
              placeholder="Buscar..."
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
            />

          </div>

        )}


        {/* Opções */}
        <div
          className="
            max-h-[300px]
            overflow-y-auto
            overscroll-contain
            p-2
          "
        >

          {values

            .filter((v) => {

              if (column !== "description") {
                return true
              }

              return v
                .toLowerCase()
                .includes(
                  search.toLowerCase()
                )

            })

            .map((v) => (

              <label
                key={v}
                className="
                  flex
                  cursor-pointer
                  items-start
                  gap-2
                  rounded-lg
                  px-2
                  py-1.5
                  text-xs
                  text-slate-700
                  transition

                  hover:bg-slate-50
                "
              >

                <input
                  type="checkbox"
                  checked={
                    filters[column].includes(v)
                  }
                  onChange={() =>
                    toggleFilter(
                      column,
                      v
                    )
                  }
                  className="
                    mt-[1px]
                    h-3.5
                    w-3.5
                    shrink-0
                    cursor-pointer
                    accent-blue-600
                  "
                />

                <span
                  className="
                    min-w-0
                    break-words
                    leading-snug
                  "
                >
                  {v}
                </span>

              </label>

            ))}


          {values.filter((v) => {

            if (column !== "description") {
              return true
            }

            return v
              .toLowerCase()
              .includes(
                search.toLowerCase()
              )

          }).length === 0 && (

            <div
              className="
                px-3
                py-6
                text-center
                text-xs
                text-slate-400
              "
            >
              Nenhum resultado encontrado.
            </div>

          )}

        </div>

      </div>,

      document.body

    )

  }

  return (

    <div className="min-w-0 rounded-xl border border-slate-200 bg-white">

{selected.length > 0 && (
  <div className="border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/80 lg:sticky lg:top-[119px] lg:z-30">
    <div className="space-y-3 px-3 py-3 sm:px-4 lg:space-y-2 lg:py-2 xl:space-y-3 xl:py-3">
      {/* Resumo da seleção */}
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex min-w-0 items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5">
          <ListChecks size={16} className="shrink-0 text-blue-600" />

          <span className="whitespace-nowrap text-sm font-medium text-slate-700">
            {selected.length} selecionados
          </span>

          <span className="text-sm text-slate-500">
            •
          </span>

          <span className="truncate text-sm font-semibold text-blue-700">
            {money(selectedTotal)}
          </span>
        </div>

        <button
          type="button"
          onClick={clearSelection}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
          title="Limpar seleção"
        >
          <X size={16} />
        </button>
        <button
          type="button"
          onClick={deleteSelected}
          disabled={isBulkUpdating || isDeleting}
          className="
            ml-auto hidden h-9 shrink-0
            items-center justify-center gap-2
            rounded-lg bg-red-600 px-4
            text-sm font-medium text-white
            shadow-sm transition
            hover:bg-red-700
            disabled:cursor-not-allowed disabled:bg-slate-300
            lg:inline-flex xl:hidden
          "
        >
          <Trash2 size={16} />
          <span>Excluir</span>
        </button>
      </div>

      {/* Ações em massa */}
      <div
        className="
          grid w-full grid-cols-1 gap-2
          sm:grid-cols-2
          lg:grid-cols-3
          xl:grid-cols-[minmax(250px,1fr)_minmax(280px,1fr)_minmax(220px,1fr)_110px]
          xl:items-center
        "
      >
        {/* Alterar data */}
        <div className="grid h-12 w-full lg:h-10 xl:h-12 grid-cols-[minmax(0,1fr)_88px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 shadow-sm">
          <div className="flex min-w-0 items-center gap-2">
            <CalendarDays
              size={16}
              className="shrink-0 text-slate-500"
            />

            <input
              type="date"
              value={bulkDate}
              onChange={(e) => setBulkDate(e.target.value)}
              className="w-full min-w-0 bg-transparent text-sm text-slate-700 outline-none"
            />
          </div>

          <button
            type="button"
            onClick={updateSelectedDate}
            disabled={!bulkDate || isBulkUpdating}
            className="inline-flex h-9 w-[88px] lg:h-8 xl:h-9 items-center justify-center rounded-lg bg-indigo-600 px-3 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Aplicar
          </button>
        </div>

        {/* Alterar status */}
        <div className="grid h-12 w-full lg:h-10 xl:h-12 grid-cols-[minmax(0,1fr)_88px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 shadow-sm">
          <div className="grid h-9 min-w-0 grid-cols-2 gap-1 overflow-hidden lg:h-8 lg:grid-cols-[3fr_2fr] xl:h-9 xl:grid-cols-2">
            <button
              type="button"
              onClick={() => setBulkStatus("PREVISTO")}
              className={`flex h-9 w-full min-w-0 items-center justify-center gap-1 overflow-hidden rounded-lg px-2 text-xs font-medium outline-none transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 lg:h-8 lg:gap-0.5 lg:px-1 lg:text-[11px] xl:h-9 xl:gap-1 xl:px-2 xl:text-sm ${
                bulkStatus === "PREVISTO"
                  ? "bg-amber-100 text-amber-700"
                  : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5" />

              <span className="truncate">
                Previsto
              </span>
            </button>

            <button
              type="button"
              onClick={() => setBulkStatus("PAGO")}
              className={`flex h-9 w-full min-w-0 items-center justify-center gap-1 overflow-hidden rounded-lg px-2 text-xs font-medium outline-none transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200 lg:h-8 lg:gap-0.5 lg:px-1 lg:text-[11px] xl:h-9 xl:gap-1 xl:px-2 xl:text-sm ${
                bulkStatus === "PAGO"
                  ? "bg-emerald-100 text-emerald-700"
                  : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5" />

              <span className="truncate">
                Pago
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={updateSelectedStatus}
            disabled={!bulkStatus || isBulkUpdating}
            className="inline-flex h-9 w-[88px] lg:h-8 xl:h-9 items-center justify-center rounded-lg bg-indigo-600 px-3 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Aplicar
          </button>
        </div>

        {/* Alterar valor */}
        <div className="grid h-12 w-full lg:h-10 xl:h-12 grid-cols-[minmax(0,1fr)_88px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 shadow-sm">
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 text-sm text-slate-500">
              R$
            </span>

            <input
              value={bulkValue}
              onChange={(e) => {
                const onlyNumbers = e.target.value.replace(/\D/g, "")

                const formatted = (
                  Number(onlyNumbers) / 100
                ).toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL"
                })

                setBulkValue(formatted)
              }}
              placeholder="Valor"
              className="w-full min-w-0 bg-transparent text-sm text-slate-700 outline-none"
            />
          </div>

          <button
            type="button"
            onClick={updateSelectedValue}
            disabled={!bulkValue || isBulkUpdating}
            className="inline-flex h-9 w-[88px] lg:h-8 xl:h-9 items-center justify-center rounded-lg bg-indigo-600 px-3 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Aplicar
          </button>
        </div>

        {/* Excluir selecionados */}
        <button
          type="button"
          onClick={deleteSelected}
          disabled={isBulkUpdating || isDeleting}
          className="
            inline-flex h-12 w-full
            items-center justify-center gap-2
            rounded-xl bg-red-600 px-4
            text-sm font-medium text-white
            shadow-sm transition
            hover:bg-red-700
            disabled:cursor-not-allowed disabled:bg-slate-300
            lg:hidden xl:inline-flex xl:w-[110px]
          "
        >
          <Trash2 size={16} />
          <span>Excluir</span>
        </button>
      </div>
    </div>
  </div>
)}
{/* VISUALIZAÇÃO PARA CELULAR E TABLET */}
<div className="space-y-3 bg-slate-50/60 p-2 lg:hidden">
  {Object.entries(groupedByDate).map(([date, list]) => {
    const collapsed = collapsedDays[date]
    const dayBalance = balanceMap[list[list.length - 1].id]
    const allDaySelected = list.every((t) =>
      selected.includes(t.id)
    )

    return (
      <section
        key={date}
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
      >
        {/* Cabeçalho do dia */}
        <div className="flex items-center gap-3 bg-slate-50 px-3 py-3">
          <input
            type="checkbox"
            checked={allDaySelected}
            onChange={() => toggleSelectDay(date)}
            className="h-4 w-4 shrink-0 cursor-pointer accent-blue-600"
            aria-label={`Selecionar lançamentos de ${formatDate(date)}`}
          />

          <button
            type="button"
            onClick={() => toggleDay(date)}
            className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-700">
                {formatDate(date)} ({weekday(date)})
              </span>

              <span
                className={`mt-0.5 block text-xs font-medium ${
                  (dayBalance ?? 0) >= 0
                    ? "text-emerald-600"
                    : "text-rose-600"
                }`}
              >
                Saldo do dia: {money(dayBalance ?? 0)}
              </span>
            </span>

            <span className="shrink-0 text-lg text-slate-500">
              {collapsed ? "▸" : "▾"}
            </span>
          </button>
        </div>

        {/* Lançamentos do dia */}
        {!collapsed && (
          <div className="divide-y divide-slate-100">
            {list.map((t) => (
              <article
                key={t.id}
                className={`p-3 transition-colors ${
                  selected.includes(t.id)
                    ? "bg-blue-50/70"
                    : "bg-white"
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(t.id)}
                    onChange={() => toggleSelect(t.id)}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-blue-600"
                    aria-label={`Selecionar ${t.description}`}
                  />

                  <div className="min-w-0 flex-1">
                    {/* Descrição e valor */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              t.type === "ENTRADA"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {t.type}
                          </span>

                          {relatedInfoMap[t.id] && (
                            <span
                              title={relatedInfoMap[t.id]}
                              className="text-blue-500"
                            >
                              <Link2 size={14} />
                            </span>
                          )}
                        </div>

                        <p
                          className="mt-1 break-words text-sm font-semibold leading-snug text-slate-800"
                          title={relatedInfoMap[t.id] || ""}
                        >
                          {t.description}
                        </p>
                      </div>

                      <p
                        className={`shrink-0 whitespace-nowrap text-right text-sm font-bold tabular-nums ${
                          t.type === "ENTRADA"
                            ? "text-emerald-600"
                            : "text-rose-600"
                        }`}
                      >
                        {t.type === "ENTRADA" ? "+" : "-"}
                        {money(t.value)}
                      </p>
                    </div>

                    {/* Informações complementares */}
                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                      <div className="min-w-0">
                        <span className="block text-slate-400">
                          Pagamento
                        </span>

                        <span className="block truncate font-medium text-slate-700">
                          {t.payment || "-"}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <span className="block text-slate-400">
                          Cartão
                        </span>

                        <span
                          className="block truncate font-medium"
                          style={{
                            color: t.card
                              ? cardColorMap[t.card] ?? "#334155"
                              : "#334155"
                          }}
                        >
                          {t.card ?? "-"}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <span className="block text-slate-400">
                          Parcela
                        </span>

                        <span className="block truncate font-medium text-slate-700">
                          {t.installment ?? "-"}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <span className="block text-slate-400">
                          Saldo
                        </span>

                        <span
                          className={`block truncate font-semibold tabular-nums ${
                            (balanceMap[t.id] ?? 0) >= 0
                              ? "text-emerald-600"
                              : "text-rose-600"
                          }`}
                        >
                          {money(balanceMap[t.id] ?? 0)}
                        </span>
                      </div>
                    </div>

                    {/* Status e ações */}
                    <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={t.status === "PAGO"}
                          onChange={() => toggleStatus(t)}
                          className="h-4 w-4 cursor-pointer accent-emerald-600"
                        />

                        <span
                          className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                            t.status === "PAGO"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {t.status}
                        </span>
                      </label>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            window.dispatchEvent(
                              new CustomEvent("openEditTransaction", {
                                detail: t
                              })
                            )
                          }
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-blue-600 transition hover:bg-blue-50"
                          title="Editar lançamento"
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          type="button"
                          onClick={() => askDeleteTransaction(t)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50"
                          title="Excluir lançamento"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    )
  })}
</div>
    <div className="hidden overflow-x-auto lg:block">
      <table className="w-full min-w-[900px] table-fixed text-[11px] xl:min-w-[1050px] xl:text-sm">

        <colgroup>
          {/* Seleção */}
          <col className="w-[3.5%]" />

          {/* Data */}
          <col className="w-[7%]" />

          {/* Tipo */}
          <col className="w-[8%]" />

          {/* Descrição */}
          <col className="w-[18%]" />

          {/* Valor */}
          <col className="w-[9%]" />

          {/* Status */}
          <col className="w-[10%]" />

          {/* Pagamento */}
          <col className="w-[10%]" />

          {/* Cartão */}
          <col className="w-[9%]" />

          {/* Parcela */}
          <col className="w-[7%]" />

          {/* Saldo */}
          <col className="w-[11%]" />

          {/* Ações */}
          <col className="w-[7.5%]" />
        </colgroup>

        <thead className="bg-slate-50 text-slate-700 border-b">

          <tr>

            <th className="p-3 text-center w-[40px]">

              <input
                type="checkbox"
                checked={selected.length===filteredData.length && filteredData.length>0}
                onChange={toggleSelectAll}
              />

            </th>

            <th
              className="cursor-pointer whitespace-nowrap p-3 text-left font-semibold"
              onClick={() =>
                setSortDirection(sortDirection === "asc" ? "desc" : "asc")
              }
            >
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <span>Data</span>

                <span aria-hidden="true">
                  {sortDirection === "asc" ? "↑" : "↓"}
                </span>
              </span>
            </th>

            {[
              ["type","Tipo"],
              ["description","Descrição"],
              ["value","Valor"],
              ["status","Status"],
              ["payment","Pagamento"],
              ["card","Cartão"],
              ["installment","Parcela"]
            ].map(([key,label])=>(

              <th key={key} className="p-3 text-center font-semibold relative">

                <div className="inline-flex items-center gap-1">

                  {label}

                  <button
                    onClick={(e) => {

                      e.stopPropagation()

                      if (openFilter === key) {

                        setOpenFilter(null)
                        setSearch("")
                        setFilterPosition(null)

                        return

                      }

                      const button =
                        e.currentTarget

                      const rect =
                        button.getBoundingClientRect()


                      const dropdownWidth =
                        key === "description"
                          ? 240
                          : 220


                      /*
                      * Calcula a posição horizontal.
                      * Impede o filtro de ultrapassar
                      * a borda direita da tela.
                      */
                      let left =
                        rect.left +
                        rect.width / 2 -
                        dropdownWidth / 2


                      const margin = 12


                      if (
                        left + dropdownWidth >
                        window.innerWidth - margin
                      ) {

                        left =
                          window.innerWidth -
                          dropdownWidth -
                          margin

                      }


                      if (left < margin) {
                        left = margin
                      }


                      setFilterPosition({
                        top:
                          rect.bottom + 6,

                        left,

                        width:
                          dropdownWidth
                      })


                      setOpenFilter(key)

                    }}
                    className="
                      rounded
                      px-1
                      text-slate-400
                      transition
                      hover:bg-slate-100
                      hover:text-slate-600
                    "
                  >
                    ▾
                  </button>

                </div>

                {openFilter===key && (
                  <FilterDropdown
                    key={key}
                    column={key as keyof Filters}
                  />
                )}

              </th>

            ))}

            <th className="p-3 text-center font-semibold">Saldo</th>
            <th className="p-3 text-center font-semibold">Ações</th>

          </tr>

        </thead>

        <tbody className="text-slate-800">

          {Object.entries(groupedByDate).map(([date,list])=>{

            const collapsed = collapsedDays[date]
            const dayBalance = balanceMap[list[list.length-1].id]

            return(

              <Fragment key={date}>

                <tr className="bg-slate-50">

                  <td className="text-center">

                    <input
                      type="checkbox"
                      checked={groupedByDate[date].every(t => selected.includes(t.id))}
                      onChange={()=>toggleSelectDay(date)}
                    />

                  </td>

                  <td colSpan={10} className="px-2 py-2 text-sm">

                    <span
                      onClick={()=>toggleDay(date)}
                      className="cursor-pointer mr-2 text-slate-600"
                    >
                      {collapsed?"▸":"▾"}
                    </span>

                    <span className="font-semibold text-slate-700">
                      {formatDate(date)} ({weekday(date)})
                    </span>

                    <span className="ml-3 text-slate-500">
                      saldo do dia: {money(dayBalance ?? 0)}
                    </span>

                  </td>

                </tr>

                {!collapsed && list.map(t=>(

                  <tr
  key={t.id}
  className={`border-t border-slate-100 transition-colors ${
    selected.includes(t.id)
      ? "bg-blue-50/70 hover:bg-blue-100/70"
      : "hover:bg-slate-50"
  }`}
>

                    <td className="p-3 text-center">

                      <input
                        type="checkbox"
                        checked={selected.includes(t.id)}
                        onChange={()=>toggleSelect(t.id)}
                      />

                    </td>

                    <td></td>

                    <td
                      className={`p-3 text-center font-semibold ${
                        t.type === "ENTRADA" ? "text-green-600" : "text-red-600"
                      }`}
                    >
                      {t.type}
                    </td>

                    <td className="min-w-0 px-4 py-3 text-center align-middle">
                      <span
                        title={relatedInfoMap[t.id] || t.description}
                        className="block max-w-full break-words font-medium leading-snug text-slate-800"
                      >
                        {t.description}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right align-middle font-medium tabular-nums text-slate-700">
                      {money(t.value)}
                    </td>

                    <td className="p-3 text-center">

                      <label className="flex items-center justify-center gap-2 cursor-pointer">

                        <input
                          type="checkbox"
                          checked={t.status === "PAGO"}
                          onChange={() => toggleStatus(t)}
                          className="w-4 h-4 accent-emerald-600 cursor-pointer"
                        />

                        <span
                          className={`px-2 py-1 text-xs font-semibold rounded-full transition
                          ${
                            t.status === "PAGO"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {t.status}
                        </span>

                      </label>

                    </td>

                    <td className="p-3 text-center">
                      {t.payment}
                    </td>

                    <td
                      className="p-3 text-center font-medium"
                      style={{color: t.card ? cardColorMap[t.card] ?? "#334155" : "#334155"}}
                    >
                      {t.card ?? "-"}
                    </td>

                    <td className="p-3 text-center">
                      {t.installment ?? "-"}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right align-middle font-semibold tabular-nums text-slate-800">
                      {money(balanceMap[t.id])}
                    </td>

                    <td className="p-3 text-center">

                      <div className="flex justify-center gap-3">

                        <button
                          onClick={()=>window.dispatchEvent(
                            new CustomEvent("openEditTransaction",{detail:t})
                          )}
                          className="text-blue-600 hover:text-blue-800"
                        >
                          <Pencil size={16}/>
                        </button>

                        <button
                          onClick={() => askDeleteTransaction(t)}
                          className="
                          w-8 h-8
                          flex items-center justify-center
                          rounded-md
                          text-red-600
                          hover:bg-red-50
                          hover:text-red-700
                          transition
                          "
                        >
                          <Trash2 size={16}/>
                        </button>

                      </div>

                    </td>

                  </tr>

                ))}

              </Fragment>

            )

          })}

        </tbody>

      </table>
    </div>

      {/* Modal de confirmação de exclusão em massa */}
      {mounted && bulkDeleteTarget && createPortal(
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-delete-title"
            className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 px-6 py-5 text-white">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                  <ShieldAlert size={22} />
                </div>
                <div>
                  <h3 id="bulk-delete-title" className="text-lg font-semibold">
                    Confirmar exclusão em massa
                  </h3>
                  <p className="text-sm text-slate-300">
                    Deseja realmente excluir os lançamentos selecionados?
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-5 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3 text-sm text-slate-600">
                  <span>Lançamentos selecionados</span>
                  <span className="font-semibold text-slate-800">{bulkDeleteTarget.selectedCount}</span>
                </div>
                {bulkDeleteTarget.linkedCount > 0 && (
                  <div className="flex items-center justify-between gap-3 text-sm text-amber-700">
                    <span>Vinculados adicionais</span>
                    <span className="font-semibold">{bulkDeleteTarget.linkedCount}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3 font-semibold text-slate-800">
                  <span>Total de lançamentos a excluir</span>
                  <span className="text-lg text-rose-600">{bulkDeleteTarget.ids.length}</span>
                </div>
              </div>

              {bulkDeleteTarget.linkedCount > 0 && (
                <div className="flex items-start gap-3 rounded-2xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-700">
                  <Link2 size={20} className="shrink-0" />
                  <p>Os lançamentos vinculados adicionais também serão excluídos.</p>
                </div>
              )}

              <div className="flex items-start gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4">
                <AlertTriangle size={20} className="shrink-0 text-rose-600" />
                <div>
                  <p className="font-medium text-rose-700">Atenção</p>
                  <p className="mt-1 text-sm text-rose-600">
                    Esta ação não poderá ser desfeita.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3 px-6 py-5 border-t border-slate-100 bg-slate-50">
              <button
                type="button"
                autoFocus
                disabled={isDeleting}
                onClick={() => setBulkDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting || isBulkUpdating}
                onClick={confirmBulkDelete}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-white hover:from-red-700 hover:to-rose-700 transition shadow-lg disabled:opacity-60"
              >
                {isDeleting ? "Excluindo..." : "Confirmar exclusão"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal de confirmação de exclusão */}
      {deleteModalOpen && deleteTarget && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4">

          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden">

            {/* Cabeçalho */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 px-6 py-5 text-white">

              <div className="flex items-center gap-3">

                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10">
                  <ShieldAlert size={22} />
                </div>

                <div>
                  <h3 className="text-lg font-semibold">
                    Confirmar exclusão
                  </h3>

                  <p className="text-sm text-slate-300">
                    {deleteHasLinked
                      ? "Esse lançamento possui vínculo com outro lançamento."
                      : "Deseja realmente excluir este lançamento?"
                    }
                  </p>
                </div>

              </div>

            </div>

            {/* Conteúdo */}
            <div className="px-6 py-5 space-y-4">

              {/* Informações do lançamento */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">

                <p className="text-sm text-slate-500 mb-1">
                  Lançamento selecionado
                </p>

                <p className="font-semibold text-slate-800">
                  {deleteTarget.description}
                </p>

                <p className="text-sm text-slate-500">
                  {money(deleteTarget.value)} • {formatDate(deleteTarget.date)}
                </p>

              </div>

              {/* Verifica se existe lançamento vinculado */}
              {deleteHasLinked ? (

                <>

                  {/* Excluir ambos os lançamentos */}
                  <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4 hover:bg-slate-50 transition cursor-pointer">

                    <input
                      type="radio"
                      name="delete-linked-choice"
                      checked={deleteAlsoRelated === true}
                      onChange={() => setDeleteAlsoRelated(true)}
                      className="mt-1"
                    />

                    <div>

                      <span className="flex items-center gap-2 font-medium text-slate-800">
                        <Link2 size={16} className="text-indigo-600" />
                        Excluir também o lançamento vinculado
                      </span>

                      <p className="text-sm text-slate-500 mt-1">
                        Principal e estorno/reembolso serão removidos juntos.
                      </p>

                    </div>

                  </label>

                  {/* Excluir somente o lançamento selecionado */}
                  <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4 hover:bg-slate-50 transition cursor-pointer">

                    <input
                      type="radio"
                      name="delete-linked-choice"
                      checked={deleteAlsoRelated === false}
                      onChange={() => setDeleteAlsoRelated(false)}
                      className="mt-1"
                    />

                    <div>

                      <span className="flex items-center gap-2 font-medium text-slate-800">
                        <AlertTriangle size={16} className="text-amber-600" />
                        Excluir somente este lançamento
                      </span>

                      <p className="text-sm text-slate-500 mt-1">
                        O vínculo será removido e o outro lançamento continuará existindo.
                      </p>

                    </div>

                  </label>

                </>

              ) : (

                /* Aviso para lançamentos sem vínculo */
                <div className="flex items-start gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4">

                  <AlertTriangle
                    size={20}
                    className="shrink-0 text-rose-600"
                  />

                  <div>

                    <p className="font-medium text-rose-700">
                      Atenção
                    </p>

                    <p className="mt-1 text-sm text-rose-600">
                      Esta ação não poderá ser desfeita.
                    </p>

                  </div>

                </div>

              )}

            </div>

            {/* Botões */}
            <div className="flex justify-end gap-3 px-6 py-5 border-t border-slate-100 bg-slate-50">

              <button
                disabled={isDeleting}
                onClick={() => {
                  setDeleteModalOpen(false)
                  setDeleteTarget(null)
                  setDeleteAlsoRelated(true)
                }}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition disabled:opacity-60"
              >
                Cancelar
              </button>

              <button
                onClick={confirmDeleteTransaction}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-white hover:from-red-700 hover:to-rose-700 transition shadow-lg disabled:opacity-60"
              >
                {isDeleting ? "Excluindo..." : "Confirmar exclusão"}
              </button>

            </div>

          </div>

        </div>
      )}

    </div>
  )
}