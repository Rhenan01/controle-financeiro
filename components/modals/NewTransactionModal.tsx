"use client"

import { supabase } from "@/lib/supabase"
import { useState, useEffect, useRef, useId } from "react"
import { Search, Plus, ChevronDown, Check, X } from "lucide-react"
import { useFinanceStore } from "../../store/financeStore"
import { v4 as uuidv4 } from "uuid"

type Props = {
  open: boolean
  onClose: () => void
  financialMonths: {
    start: string
    end: string
    label: string
  }[]
}

export default function NewTransactionModal({ open, onClose, financialMonths }: Props) {

  const addTransaction = useFinanceStore((s) => s.addTransaction)
  const updateTransaction = useFinanceStore((s) => s.updateTransaction)

  const [editId, setEditId] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [data, setData] = useState("")
  const [tipo, setTipo] = useState("")
  const [descricao, setDescricao] = useState("")
  const [valor, setValor] = useState("")
  const [status, setStatus] = useState("")
  const [formaPagamento, setFormaPagamento] = useState("")
  const [cartao, setCartao] = useState("")

  const [parcelaAtual, setParcelaAtual] = useState("")
  const [parcelaTotal, setParcelaTotal] = useState("")
  const [installmentOriginal, setInstallmentOriginal] = useState<string | null>(null)

  const [descriptions,setDescriptions] = useState<string[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [configError, setConfigError] = useState("")
  const [descriptionBusy, setDescriptionBusy] = useState(false)
  const [payments,setPayments] = useState<string[]>([])
  const [cards,setCards] = useState<string[]>([])
  const [gerarEstornoReembolso, setGerarEstornoReembolso] = useState(false)
  const [descricaoEstornoReembolso, setDescricaoEstornoReembolso] = useState("")
  const [ativarDesconto, setAtivarDesconto] = useState(false)
  const [valorDesconto, setValorDesconto] = useState("")
  const [dataDesconto, setDataDesconto] = useState("")
  const [dataEstornoReembolso, setDataEstornoReembolso] = useState("")
  const [valorEstornoReembolso, setValorEstornoReembolso] = useState("")

  const inputStyle =
  "w-full border border-gray-300 rounded-lg p-2.5 text-sm text-slate-800 bg-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"

  function resetForm() {

    setDescriptionBusy(false)
    setEditId(null)
    setData("")
    setTipo("")
    setDescricao("")
    setValor("")
    setStatus("")
    setFormaPagamento("")
    setCartao("")
    setParcelaAtual("")
    setParcelaTotal("")
    setInstallmentOriginal(null)
    setGerarEstornoReembolso(false)
    setDescricaoEstornoReembolso("")
    setAtivarDesconto(false)
    setValorDesconto("")
    setDataDesconto("")
    setDataEstornoReembolso("")
    setValorEstornoReembolso("")
  }

  function handleClose() {
    if (descriptionBusy) return
    resetForm()
    onClose()
  }
  function getLastDayOfMonth(year: number, month1to12: number) {
    return new Date(year, month1to12, 0).getDate()
  }

  function buildRefundDateForInstallmentMonth(
    baseRefundDate: string,
    principalDate: string
  ) {
    const [refundYear, refundMonth, refundDay] = baseRefundDate.split("-").map(Number)
    const [principalYear, principalMonth] = principalDate.split("-").map(Number)

    const lastDay = getLastDayOfMonth(principalYear, principalMonth)
    const safeDay = Math.min(refundDay, lastDay)

    return `${principalYear}-${String(principalMonth).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`
  }
  const formatCurrency = (value: string) => {

    const number = value.replace(/\D/g, "")
    const amount = Number(number) / 100

    return amount.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    })

  }

  const handleValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {

    const formatted = formatCurrency(e.target.value)
    setValor(formatted)

  }
  const handleDiscountValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCurrency(e.target.value)
    setValorDesconto(formatted)
  }

  function getDefaultRefundDate(
    originalDate: string,
    paymentMethod: string,
    financialMonths: { start: string; end: string; label: string }[]
  ) {
    return getLinkedRefundDate(originalDate, paymentMethod, financialMonths)
  }
  const handleRefundValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCurrency(e.target.value)
    setValorEstornoReembolso(formatted)
  }
  // carregar dados das configurações
  useEffect(()=>{

    if (!open) return

    let active = true
    async function loadConfig(){
      const { data: auth } = await supabase.auth.getUser()
      if (!active || !auth.user) return

      const {data:desc, error:descError} = await supabase
      .from("description_categories")
      .select("description, category")
      .eq("user_id", auth.user.id)
      .order("description")

      const {data:pay} = await supabase
      .from("payment_methods")
      .select("name")
      .order("name")

      const {data:cards} = await supabase
      .from("cards")
      .select("name")
      .order("name")

      if (!active) return
      if (descError) {
        setConfigError("Não foi possível carregar as descrições e categorias.")
      } else if (desc) {
        setConfigError("")
        setDescriptions(Array.from(new Set<string>(desc.map(i => i.description).filter(Boolean))).sort((a,b) => a.localeCompare(b, "pt-BR")))
        setCategories(Array.from(new Set<string>(desc.map(i => i.category).filter(Boolean))).sort((a,b) => a.localeCompare(b, "pt-BR")))
      }
      if(pay) setPayments(pay.map(i=>i.name))
      if(cards) setCards(cards.map(i=>i.name))

    }

    loadConfig()
    return () => { active = false }

  },[open])

  function formatDateLocal(date: Date) {

    const yyyy = date.getFullYear()
    const mm = String(date.getMonth() + 1).padStart(2, "0")
    const dd = String(date.getDate()).padStart(2, "0")

    return `${yyyy}-${mm}-${dd}`

  }
  useEffect(() => {

function handleEdit(event: any) {
  const t = event.detail


  setEditId(t.id)
  setAtivarDesconto(false)
  setValorDesconto("")
  setDataDesconto(formatDateLocal(new Date()))
  setData(t.date)
  setTipo(t.type || "")
  setDescricao(t.description || "")

  setValor(
    t.value
      ? Number(t.value).toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL"
        })
      : ""
  )

  setStatus(t.status || "")
  setFormaPagamento(t.payment || "")
  setCartao(t.card || "")

  if (t.installment) {
    const [atual, total] = t.installment.split("/")
    setParcelaAtual(atual)
    setParcelaTotal(total)
    setInstallmentOriginal(t.installment)
  } else {
    setParcelaAtual("")
    setParcelaTotal("")
    setInstallmentOriginal(null)
  }

  if (t.related_transaction_id && t.related_transaction_role === "PRINCIPAL") {
    setGerarEstornoReembolso(true)

    supabase
      .from("transactions")
      .select("description, date, value")
      .eq("id", t.related_transaction_id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) {
          console.error("Erro ao buscar lançamento relacionado:", error)
          setDescricaoEstornoReembolso("")
          setDataEstornoReembolso(
            getDefaultRefundDate(t.date, t.payment || "", financialMonths)
          )
          setValorEstornoReembolso(
            Number(t.value || 0).toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL"
            })
          )
          return
        }

        setDescricaoEstornoReembolso(data?.description || "")
        setDataEstornoReembolso(
          data?.date || getDefaultRefundDate(t.date, t.payment || "", financialMonths)
        )
        setValorEstornoReembolso(
          data?.value
            ? Number(data.value).toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL"
              })
            : Number(t.value || 0).toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL"
              })
        )
      })
      } else {
        setGerarEstornoReembolso(false)
        setDescricaoEstornoReembolso("")
        setDataEstornoReembolso(
          getDefaultRefundDate(t.date, t.payment || "", financialMonths)
        )
        setValorEstornoReembolso(
          Number(t.value || 0).toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL"
          })
        )
      }
      }

    window.addEventListener("openEditTransaction", handleEdit)

    return () => {
      window.removeEventListener("openEditTransaction", handleEdit)
    }

  }, [])

  useEffect(() => {
    if (!gerarEstornoReembolso) return

    const baseDate = data || formatDateLocal(new Date())

    setDataEstornoReembolso((prev) => {
      if (prev) return prev
      return getDefaultRefundDate(baseDate, formaPagamento, financialMonths)
    })
  }, [gerarEstornoReembolso, data, formaPagamento, financialMonths])

  useEffect(() => {
    async function handleKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented || (e.target instanceof Element && e.target.closest("[data-description-picker]"))) return
      if (e.key === "Escape") {
        handleClose()
        return
      }

      if (e.key === "Enter") {
        const target = e.target as HTMLElement | null
        const tagName = target?.tagName?.toLowerCase()

        const isButton = tagName === "button"
        const isTextarea = tagName === "textarea"

        if (isButton || isTextarea) return
        if (isSaving) return
        if (!isFormValid()) return

        e.preventDefault()
        await handleSave()
      }
    }

    if (open) {
      window.addEventListener("keydown", handleKeyDown)
    }

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [
    open,
    isSaving,
    descriptionBusy,
    data,
    tipo,
    descricao,
    valor,
    status,
    formaPagamento,
    cartao,
    parcelaAtual,
    parcelaTotal,
    gerarEstornoReembolso,
    descricaoEstornoReembolso,
    ativarDesconto,
    valorDesconto,
    dataDesconto
  ])

  useEffect(() => {
    if (formaPagamento !== "CRÉDITO" && formaPagamento !== "PIX") {
      setParcelaAtual("")
      setParcelaTotal("")
      setInstallmentOriginal(null)
    }
  }, [formaPagamento])

  const estornoReembolsoOptions = descriptions.filter((d: string) => {
  const texto = d.toUpperCase().trim()
  return texto.startsWith("ESTORNO") || texto.startsWith("REEMBOLSO")
  })

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  if (!open) return null



  function subDays(dateString: string, days: number) {
    const [year, month, day] = dateString.split("-").map(Number)
    const date = new Date(year, month - 1, day)
    date.setDate(date.getDate() - days)
    return formatDateLocal(date)
  }
  function getLinkedRefundDate(
    originalDate: string,
    paymentMethod: string,
    financialMonths: { start: string; end: string; label: string }[]
  ) {
    const pagamento = (paymentMethod || "").toUpperCase()

    if (pagamento === "CRÉDITO") {
      return subDays(originalDate, 1)
    }

    const periodo = financialMonths.find(
      (m) => originalDate >= m.start && originalDate <= m.end
    )

    if (periodo) {
      return periodo.end
    }

    return originalDate
  }
  function isFormValid() {
    if (descriptionBusy) return false
    if (!data || !tipo || !descricao || !valor || !status || !formaPagamento) {
      return false
    }

    const valorNumerico = Number(valor.replace(/\D/g, "")) / 100
    if (valorNumerico <= 0) return false

    if ((formaPagamento === "CRÉDITO" || formaPagamento === "DÉBITO") && !cartao) {
      return false
    }

    const temParcelaAtual = !!parcelaAtual.trim()
    const temParcelaTotal = !!parcelaTotal.trim()

    if ((temParcelaAtual && !temParcelaTotal) || (!temParcelaAtual && temParcelaTotal)) {
      return false
    }

    if (temParcelaAtual && temParcelaTotal) {
      const atual = Number(parcelaAtual)
      const total = Number(parcelaTotal)

      if (
        Number.isNaN(atual) ||
        Number.isNaN(total) ||
        atual <= 0 ||
        total <= 0 ||
        atual > total
      ) {
        return false
      }
    }

    if (gerarEstornoReembolso) {
      const valorEstornoNumerico = Number(valorEstornoReembolso.replace(/\D/g, "")) / 100

      if (!descricaoEstornoReembolso) return false
      if (!dataEstornoReembolso) return false
      if (!valorEstornoReembolso || valorEstornoNumerico <= 0) return false
    }

    if (ativarDesconto) {
      const valorDescontoNumerico = Number(valorDesconto.replace(/\D/g, "")) / 100

      if (!valorDesconto || valorDescontoNumerico <= 0) return false
      if (!dataDesconto) return false
      if (valorDescontoNumerico >= valorNumerico) return false
    }

    return true
  }
  function validateForm() {
    if (!data) {
      alert("Preencha a data.")
      return false
    }

    if (!tipo) {
      alert("Selecione o tipo.")
      return false
    }

    if (!descricao) {
      alert("Selecione a descrição.")
      return false
    }

    const valorNumerico = Number(valor.replace(/\D/g, "")) / 100
    if (!valor || valorNumerico <= 0) {
      alert("Informe um valor válido.")
      return false
    }

    if (!status) {
      alert("Selecione o status.")
      return false
    }

    if (!formaPagamento) {
      alert("Selecione a forma de pagamento.")
      return false
    }

    if ((formaPagamento === "CRÉDITO" || formaPagamento === "DÉBITO") && !cartao) {
      alert("Selecione o cartão.")
      return false
    }

    const temParcelaAtual = !!parcelaAtual.trim()
    const temParcelaTotal = !!parcelaTotal.trim()

    if (temParcelaAtual && !temParcelaTotal) {
      alert("Preencha o total de parcelas.")
      return false
    }

    if (!temParcelaAtual && temParcelaTotal) {
      alert("Preencha a parcela atual.")
      return false
    }

    if (temParcelaAtual && temParcelaTotal) {
      const atual = Number(parcelaAtual)
      const total = Number(parcelaTotal)

      if (
        Number.isNaN(atual) ||
        Number.isNaN(total) ||
        atual <= 0 ||
        total <= 0 ||
        !Number.isInteger(atual) ||
        !Number.isInteger(total)
      ) {
        alert("As parcelas devem ser números inteiros maiores que zero.")
        return false
      }

      if (atual > total) {
        alert("A parcela atual não pode ser maior que o total de parcelas.")
        return false
      }
    }

    if (gerarEstornoReembolso) {
      const valorEstornoNumerico = Number(valorEstornoReembolso.replace(/\D/g, "")) / 100
      if (!descricaoEstornoReembolso) {
        alert("Selecione uma opção de estorno/reembolso.")
        return false
      }

      if (!dataEstornoReembolso) {
        alert("Selecione a data do estorno/reembolso.")
        return false
      }
      if (!valorEstornoReembolso || valorEstornoNumerico <= 0) {
        alert("Informe um valor de estorno/reembolso válido.")
        return false
      }
    }

    if (ativarDesconto) {
      const valorDescontoNumerico = Number(valorDesconto.replace(/\D/g, "")) / 100

      if (!valorDesconto || valorDescontoNumerico <= 0) {
        alert("Informe um valor de desconto válido.")
        return false
      }

      if (!dataDesconto) {
        alert("Selecione a data do desconto.")
        return false
      }

      if (valorDescontoNumerico >= valorNumerico) {
        alert("O valor do desconto deve ser menor que o valor atual do lançamento.")
        return false
      }
    }

    return true
  }
  async function handleSave() {
    if (isSaving || descriptionBusy) return

    setIsSaving(true)

    try {
    const { data: authData } = await supabase.auth.getUser()
    const user = authData.user

    if (!user) return

    if (!validateForm()) return

    const valorNumerico = Number(valor.replace(/\D/g, "")) / 100
    const valorEstornoNumerico = Number(valorEstornoReembolso.replace(/\D/g, "")) / 100
    if (!editId && (formaPagamento === "CRÉDITO" || formaPagamento === "PIX") && parcelaTotal) {

      const total = Number(parcelaTotal)
      const atual = Number(parcelaAtual || 1)

      const [year, month, day] = data.split("-").map(Number)

      for (let i = atual; i <= total; i++) {
        const parcelaDate = new Date(year, month - 1 + (i - atual), day)
        const principalDate = formatDateLocal(parcelaDate)

        const principalId = uuidv4()
        const relatedId = gerarEstornoReembolso ? uuidv4() : null

        await addTransaction(
          {
            id: principalId,
            date: principalDate,
            type: tipo as "ENTRADA" | "SAÍDA",
            description: descricao,
            value: valorNumerico,
            status: status as "PAGO" | "PREVISTO",
            payment: formaPagamento,
            card: cartao,
            installment: `${i}/${total}`,
            related_transaction_id: relatedId,
            related_transaction_role: relatedId ? "PRINCIPAL" : null
          },
          user.id
        )

        if (gerarEstornoReembolso && relatedId) {
          await addTransaction(
            {
              id: relatedId,
              date: dataEstornoReembolso
                ? buildRefundDateForInstallmentMonth(dataEstornoReembolso, principalDate)
                : getLinkedRefundDate(principalDate, formaPagamento, financialMonths),
              type: "ENTRADA",
              description: descricaoEstornoReembolso,
              value: valorEstornoNumerico,
              status: status as "PAGO" | "PREVISTO",
              payment: "PIX",
              card: undefined,
              installment: `${i}/${total}`,
              related_transaction_id: principalId,
              related_transaction_role: "ESTORNO_REEMBOLSO"
            },
            user.id
          )
        }
      }

} else {
  if (editId) {
    const valorDescontoNumerico = Number(valorDesconto.replace(/\D/g, "")) / 100

    const valorFinalPrincipal = ativarDesconto
  ? valorNumerico - valorDescontoNumerico
  : valorNumerico
  let installmentFinal: string | null = null

  if (formaPagamento === "CRÉDITO" || formaPagamento === "PIX") {
    if (parcelaAtual.trim() && parcelaTotal.trim()) {
      installmentFinal = `${parcelaAtual}/${parcelaTotal}`
    } else {
      installmentFinal = installmentOriginal
    }
  }
    const transaction = {
      id: editId,
      date: data,
      type: tipo as "ENTRADA" | "SAÍDA",
      description: descricao,
      value: valorFinalPrincipal,
      status: status as "PAGO" | "PREVISTO",
      payment: formaPagamento,
      card:
        formaPagamento === "CRÉDITO" || formaPagamento === "DÉBITO"
          ? cartao
          : undefined,
      installment: installmentFinal ?? undefined
        }

    await updateTransaction(editId, transaction)
    await supabase
      .from("transactions")
      .update({
        card:
          formaPagamento === "CRÉDITO" || formaPagamento === "DÉBITO"
            ? cartao
            : null,
        installment: installmentFinal
      })
      .eq("id", editId)
  if (ativarDesconto) {
    await addTransaction(
      {
        id: uuidv4(),
        date: dataDesconto,
        type: "SAÍDA",
        description: descricao,
        value: valorDescontoNumerico,
        status: "PAGO",
        payment: formaPagamento,
        card:
          formaPagamento === "CRÉDITO" || formaPagamento === "DÉBITO"
            ? cartao
            : undefined,
        installment: undefined
      },
      user.id
    )
  }
    const { data: current, error: currentError } = await supabase
      .from("transactions")
      .select("related_transaction_id, related_transaction_role")
      .eq("id", editId)
      .single()

    if (currentError) {
      throw currentError
    }

    const jaEraPrincipal = current?.related_transaction_role === "PRINCIPAL"
    const relatedIdAtual = current?.related_transaction_id || null

    if (gerarEstornoReembolso) {
      if (jaEraPrincipal && relatedIdAtual) {
        await supabase
          .from("transactions")
          .update({
            date: dataEstornoReembolso,
            type: "ENTRADA",
            description: descricaoEstornoReembolso,
            value: valorEstornoNumerico,
            status: status,
            payment: "PIX",
            card: null,
            installment: installmentFinal
          })
          .eq("id", relatedIdAtual)
      } else {
        const novoRelatedId = uuidv4()

        await supabase
          .from("transactions")
          .update({
            related_transaction_id: novoRelatedId,
            related_transaction_role: "PRINCIPAL"
          })
          .eq("id", editId)

        await addTransaction(
          {
            id: novoRelatedId,
            date: dataEstornoReembolso,
            type: "ENTRADA",
            description: descricaoEstornoReembolso,
            value: valorEstornoNumerico,
            status: status as "PAGO" | "PREVISTO",
            payment: "PIX",
            card: undefined,
            installment: installmentFinal ?? undefined,
            related_transaction_id: editId,
            related_transaction_role: "ESTORNO_REEMBOLSO"
          },
          user.id
        )
      }
    } else {
      if (jaEraPrincipal && relatedIdAtual) {
        await supabase
          .from("transactions")
          .delete()
          .eq("id", relatedIdAtual)

        await supabase
          .from("transactions")
          .update({
            related_transaction_id: null,
            related_transaction_role: null
          })
          .eq("id", editId)
      }
    }
} else {
    const principalId = uuidv4()
    const relatedId = gerarEstornoReembolso ? uuidv4() : null

    await addTransaction(
      {
        id: principalId,
        date: data,
        type: tipo as "ENTRADA" | "SAÍDA",
        description: descricao,
        value: valorNumerico,
        status: status as "PAGO" | "PREVISTO",
        payment: formaPagamento,
        card: cartao,
        installment: parcelaTotal ? `${parcelaAtual}/${parcelaTotal}` : undefined,
        related_transaction_id: relatedId,
        related_transaction_role: relatedId ? "PRINCIPAL" : null
      },
      user.id
    )

    if (gerarEstornoReembolso && relatedId) {
      await addTransaction(
        {
          id: relatedId,
          date: dataEstornoReembolso || getLinkedRefundDate(data, formaPagamento, financialMonths),
          type: "ENTRADA",
          description: descricaoEstornoReembolso,
          value: valorEstornoNumerico,
          status: status as "PAGO" | "PREVISTO",
          payment: "PIX",
          card:undefined,
          installment: parcelaTotal ? `${parcelaAtual}/${parcelaTotal}` : undefined,
          related_transaction_id: principalId,
          related_transaction_role: "ESTORNO_REEMBOLSO"
        },
        user.id
      )
    }
  }
}

    const refreshedUser = await supabase.auth.getUser()

    if (refreshedUser.data.user?.id) {
      await useFinanceStore.getState().loadTransactions(refreshedUser.data.user.id)
    }

    handleClose()

   } catch (error) {
    console.error("Erro ao salvar lançamento:", error)
    alert("Ocorreu um erro ao salvar o lançamento.")
  } finally {
    setIsSaving(false)
  }
}

  return (

      <div
        onClick={handleClose}
        className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/50 p-2 sm:p-4"
      >

      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="transaction-modal-title"
        className="flex max-h-[calc(100dvh-1rem)] w-full max-w-[520px] flex-col overflow-hidden rounded-2xl bg-white shadow-xl sm:max-h-[calc(100dvh-2rem)]"
      >

        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-4 sm:px-6">

          <h2
            id="transaction-modal-title"
            className="text-lg font-semibold text-slate-800 sm:text-xl"
          >
            {editId ? "Editar lançamento" : "Novo lançamento"}
          </h2>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar modal"
            className="flex h-9 w-9 items-center justify-center rounded-full text-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>

          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
            <div className="grid gap-3">

          <input
            type="date"
            value={data || ""}
            onChange={(e) => setData(e.target.value)}
            className={inputStyle}
          />

          <select
            value={tipo || ""}
            onChange={(e) => setTipo(e.target.value)}
            className={inputStyle}
          >
            <option value="">Tipo</option>
            <option>ENTRADA</option>
            <option>SAÍDA</option>
          </select>


          {/* DESCRIÇÃO DINÂMICA */}
          <DescriptionPicker
            value={descricao}
            onChange={setDescricao}
            descriptions={descriptions}
            categories={categories}
            configError={configError}
            onBusyChange={setDescriptionBusy}
            onCreated={(description) => {
              setDescriptions(prev => Array.from(new Set([...prev, description])).sort((a,b) => a.localeCompare(b, "pt-BR")))
              setDescricao(description)
            }}
            disabled={isSaving}
          />


          <input
            value={valor || ""}
            onChange={handleValueChange}
            placeholder="R$ 0,00"
            className={inputStyle}
          />


          <select
            value={status || ""}
            onChange={(e) => setStatus(e.target.value)}
            className={inputStyle}
          >
            <option value="">Status</option>
            <option>PAGO</option>
            <option>PREVISTO</option>
          </select>


          {/* PAGAMENTO DINÂMICO */}

          <select
            value={formaPagamento}
            onChange={(e) => {
              const novoPagamento = e.target.value
              setFormaPagamento(novoPagamento)

              if (novoPagamento !== "CRÉDITO" && novoPagamento !== "DÉBITO") {
                setCartao("")
              }

              if (novoPagamento !== "CRÉDITO" && novoPagamento !== "PIX") {
                setParcelaAtual("")
                setParcelaTotal("")
              }
            }}
            className={inputStyle}
          >

            <option value="">Forma de pagamento</option>

            {payments.map(p=>(
              <option key={p} value={p}>{p}</option>
            ))}

          </select>


          {(formaPagamento === "CRÉDITO" || formaPagamento === "DÉBITO") && (

            <select
              value={cartao || ""}
              onChange={(e)=>setCartao(e.target.value)}
              className={inputStyle}
            >

              <option value="">Cartão</option>

              {cards.map(c=>(
                <option key={c} value={c}>{c}</option>
              ))}

            </select>

          )}


          {(formaPagamento === "CRÉDITO" || formaPagamento === "PIX") && (

            <div className="grid grid-cols-2 gap-3">

              <input
                value={parcelaAtual || ""}
                onChange={(e) => setParcelaAtual(e.target.value)}
                placeholder="Parcela atual"
                className={inputStyle}
              />

              <input
                value={parcelaTotal || ""}
                onChange={(e) => setParcelaTotal(e.target.value)}
                placeholder="Total parcelas"
                disabled={!!editId && !!installmentOriginal}
                className={`${inputStyle} disabled:bg-gray-100`}
              />

            </div>

          )}

        </div>

        {tipo === "SAÍDA" && (
          <div className="space-y-3 mt-3">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={gerarEstornoReembolso}
                disabled={ativarDesconto}
                onChange={(e) => {
                  const checked = e.target.checked
                  setGerarEstornoReembolso(checked)

                  if (checked) {
                    setAtivarDesconto(false)
                    setValorDesconto("")
                    setDataDesconto("")
                    setValorEstornoReembolso(valor || formatCurrency("0"))
                    setDataEstornoReembolso(
                      getDefaultRefundDate(data || formatDateLocal(new Date()), formaPagamento, financialMonths)
                    )
                  } else {
                    setDescricaoEstornoReembolso("")
                    setDataEstornoReembolso("")
                  }
                }}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
              Gerar estorno/reembolso vinculado automaticamente
            </label>

            {gerarEstornoReembolso && (
              <div className="grid gap-3">
                <DescriptionPicker
                  value={descricaoEstornoReembolso}
                  onChange={setDescricaoEstornoReembolso}
                  descriptions={estornoReembolsoOptions}
                  categories={categories}
                  placeholder="Selecione o estorno/reembolso"
                  disabled={isSaving}
                />

                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="date"
                    value={dataEstornoReembolso}
                    onChange={(e) => setDataEstornoReembolso(e.target.value)}
                    className={inputStyle}
                  />

                  <input
                    value={valorEstornoReembolso}
                    onChange={handleRefundValueChange}
                    placeholder="Valor do estorno"
                    className={inputStyle}
                  />
                </div>
              </div>
            )}
          </div>
        )}
        {editId && tipo === "SAÍDA" && (
          <div className="space-y-3 mt-3">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={ativarDesconto}
                disabled={gerarEstornoReembolso}
                onChange={(e) => {
                  const checked = e.target.checked
                  setAtivarDesconto(checked)

                  if (checked) {
                    setGerarEstornoReembolso(false)
                    setDescricaoEstornoReembolso("")
                    setDataEstornoReembolso("")

                    setDataDesconto(formatDateLocal(new Date()))
                  } else {
                    setValorDesconto("")
                    setDataDesconto("")
                  }
                }}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
              Descontar parte deste lançamento
            </label>

            {ativarDesconto && (
              <div className="grid gap-3">
                <input
                  value={valorDesconto}
                  onChange={handleDiscountValueChange}
                  placeholder="Valor a descontar"
                  className={inputStyle}
                />

                <input
                  type="date"
                  value={dataDesconto}
                  onChange={(e) => setDataDesconto(e.target.value)}
                  className={inputStyle}
                />
              </div>
            )}
          </div>
        )}
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-slate-100 bg-white px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex sm:justify-end sm:px-6 sm:py-4">

          <button
            onClick={handleClose}
            className="w-full rounded-lg bg-gray-200 px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-300 sm:w-auto"
          >
            Cancelar
          </button>

<button
  onClick={handleSave}
  disabled={isSaving || !isFormValid()}
  className={`
    w-full px-5 py-2 text-sm text-white rounded-xl sm:w-auto transition-all duration-300

    ${(isSaving || !isFormValid())
      ? "bg-gray-300 text-gray-500 cursor-not-allowed opacity-80"
      : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 hover:shadow-xl hover:-translate-y-0.5 active:scale-95"}
  `}
>
  {isSaving ? (
    <span className="flex items-center gap-2">
      <span className="w-4 h-4 border-2 border-white/70 border-t-transparent rounded-full animate-spin" />
      Salvando...
    </span>
  ) : (
    "Salvar"
  )}
</button>

        </div>

      </div>

    </div>

  )

}

// Seletor pesquisável: a busca nunca substitui a descrição selecionada.
function normalizeDescription(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim()
}

type DescriptionPickerProps = {
  value: string
  onChange: (value: string) => void
  descriptions: string[]
  categories: string[]
  onCreated?: (value: string) => void
  configError?: string
  onBusyChange?: (busy: boolean) => void
  placeholder?: string
  disabled?: boolean
}

function DescriptionPicker({ value, onChange, descriptions, categories, onCreated, configError, onBusyChange, placeholder = "Descrição", disabled }: DescriptionPickerProps) {
  const [expanded, setExpanded] = useState(false)
  const [query, setQuery] = useState("")
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState("")
  const [category, setCategory] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const rootRef = useRef<HTMLDivElement>(null)
  const savingRef = useRef(false)
  const panelId = useId()
  useEffect(() => {
    onBusyChange?.(adding || saving)
    return () => onBusyChange?.(false)
  }, [adding, saving, onBusyChange])
  const options = Array.from(new Set([...descriptions, ...(value ? [value] : [])]))
  const results = options.filter(d => normalizeDescription(d).includes(normalizeDescription(query)))
  const duplicate = descriptions.some(d => normalizeDescription(d) === normalizeDescription(name))
  const canCreate = !!name.trim() && !!category && categories.includes(category) && !duplicate && !configError && !saving && !disabled

  useEffect(() => {
    function outside(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setExpanded(false)
    }
    document.addEventListener("pointerdown", outside)
    return () => document.removeEventListener("pointerdown", outside)
  }, [])

  function startAdding() {
    setName(expanded && query !== value ? query.trim() : "")
    setCategory("")
    setError("")
    setExpanded(false)
    setAdding(true)
  }

  async function createDescription() {
    if (!canCreate || savingRef.current || !onCreated) return
    savingRef.current = true
    setSaving(true)
    setError("")
    const description = name.trim().toUpperCase()
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser()
      if (authError || !auth.user) throw new Error("Sessão indisponível. Entre novamente.")
      // Confere a categoria e duplicidades na base do usuário antes de inserir.
      const { data: rows, error: readError } = await supabase.from("description_categories").select("description, category").eq("user_id", auth.user.id)
      if (readError) throw readError
      if (!rows?.some(row => row.category === category)) {
        setError("Esta categoria não está mais disponível. Reabra o modal.")
        return
      }
      if (rows.some(row => normalizeDescription(row.description || "") === normalizeDescription(description))) {
        setError("Essa descrição já existe. Reabra o modal para atualizar a lista.")
        return
      }
      const { error: insertError } = await supabase.from("description_categories").insert({ user_id: auth.user.id, description, category })
      if (insertError) {
        setError(insertError.code === "23505" ? "Essa descrição já existe." : "Não foi possível cadastrar a descrição. Tente novamente.")
        return
      }
      onCreated(description)
      setAdding(false)
      setQuery("")
    } catch (err) {
      console.error("Erro ao cadastrar descrição:", err)
      setError("Não foi possível cadastrar a descrição. Verifique sua conexão e sessão.")
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <div ref={rootRef} data-description-picker className="min-w-0 space-y-2" onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) setExpanded(false)
    }} onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === "Escape") {
        event.stopPropagation()
        if (event.key === "Escape") {
          event.preventDefault()
          if (!saving) { setExpanded(false); setAdding(false) }
        } else if (event.target instanceof HTMLInputElement) {
          event.preventDefault()
          if (adding) void createDescription()
          else if (expanded && results.length === 1) { onChange(results[0]); setExpanded(false); setQuery("") }
        }
      }
    }}>
      <div className="flex min-w-0 items-stretch gap-2">
        <div className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-200">
          <Search size={16} className="shrink-0 text-slate-400" />
          <input
            type="text"
            value={expanded ? query : value}
            placeholder={placeholder}
            aria-label={placeholder}
            aria-expanded={expanded}
            aria-controls={expanded ? panelId : undefined}
            autoComplete="off"
            disabled={disabled || saving || adding}
            onFocus={(event) => {
              if (!expanded) {
                setQuery(value)
                setExpanded(true)
                event.currentTarget.select()
              }
            }}
            onClick={() => {
              if (!expanded) { setQuery(value); setExpanded(true) }
            }}
            onChange={(event) => {
              setQuery(event.target.value)
              setExpanded(true)
            }}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-slate-800 outline-none placeholder:text-slate-500 disabled:opacity-50 sm:text-sm"
          />
          <button
            type="button"
            disabled={disabled || saving || adding}
            aria-label={expanded ? "Fechar opções" : "Mostrar todas as opções"}
            aria-expanded={expanded}
            onClick={() => {
              setQuery("")
              setExpanded(!expanded)
            }}
            className="flex h-9 w-7 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100 disabled:opacity-50"
          >
            <ChevronDown size={16} className={expanded ? "rotate-180" : ""} />
          </button>
        </div>
        {onCreated && <button type="button" disabled={disabled || saving} onClick={() => adding ? setAdding(false) : startAdding()} title="Nova descrição" aria-label="Cadastrar nova descrição" className="flex min-h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100 disabled:opacity-50"><Plus size={20} /></button>}
      </div>
      {configError && <p className="text-xs text-rose-600" role="alert">{configError}</p>}
      {expanded && (
        <div id={panelId} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="max-h-[min(200px,30dvh)] overflow-y-auto overscroll-contain p-1">
            {results.map(d => <button type="button" key={d} onClick={() => { onChange(d); setExpanded(false); setQuery("") }} className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-blue-50 ${d === value ? "bg-blue-50 font-medium text-blue-700" : "text-slate-700"}`}><span className="min-w-0 flex-1 break-words">{d}</span>{d === value && <Check size={16} className="shrink-0" />}</button>)}
            {!results.length && <p className="p-3 text-center text-sm text-slate-500">Nenhuma descrição encontrada.</p>}
          </div>
          {onCreated && <button type="button" onClick={startAdding} className="flex min-h-11 w-full items-center gap-2 border-t border-slate-100 px-3 py-2 text-left text-sm font-medium text-blue-600 hover:bg-blue-50"><Plus size={16} /> Cadastrar nova descrição</button>}
        </div>
      )}
      {adding && (
        <div className="space-y-3 rounded-xl border border-blue-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-2 text-sm font-semibold text-blue-700"><span className="flex items-center gap-2"><Plus size={17} /> Nova descrição</span><button type="button" disabled={saving} onClick={() => setAdding(false)} aria-label="Fechar cadastro" className="p-2 text-slate-500"><X size={16} /></button></div>
          <label className="block space-y-1 text-xs font-medium text-slate-600"><span>Descrição</span><input autoFocus value={name} disabled={saving} onChange={e => { setName(e.target.value); setError("") }} placeholder="Ex.: FARMÁCIA" className="w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2.5 text-base uppercase text-slate-800 outline-none focus:ring-2 focus:ring-blue-500 sm:text-sm" /></label>
          <label className="block space-y-1 text-xs font-medium text-slate-600"><span>Categoria</span><select value={category} disabled={saving} onChange={e => setCategory(e.target.value)} className="w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2.5 text-base text-slate-800 outline-none focus:ring-2 focus:ring-blue-500 sm:text-sm"><option value="">Selecione uma categoria</option>{categories.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
          <p className="text-xs text-slate-500">{categories.length ? "Novas categorias podem ser cadastradas em Configurações." : "Nenhuma categoria disponível. Cadastre uma em Configurações."}</p>
          {(duplicate || error) && <p role="alert" className="text-xs text-rose-600">{error || "Essa descrição já existe."}</p>}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end"><button type="button" disabled={saving} onClick={() => setAdding(false)} className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 disabled:opacity-50">Cancelar</button><button type="button" disabled={!canCreate} onClick={() => void createDescription()} className="min-h-10 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">{saving ? "Adicionando..." : "Adicionar"}</button></div>
        </div>
      )}
    </div>
  )
}
