package br.com.panorama.processos

import android.graphics.Color
import android.os.Bundle
import android.view.View
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // Ícones claros nas barras do sistema, sobre o navy do cabeçalho e das abas.
    val bars = SystemBarStyle.dark(Color.TRANSPARENT)
    enableEdgeToEdge(bars, bars)
    super.onCreate(savedInstanceState)

    // O app desenha de borda a borda (obrigatório no Android 15+). Aqui o WebView
    // é recuado das barras do sistema, do recorte da câmera e do teclado: assim
    // nada fica coberto, seja qual for a versão do WebView do aparelho.
    val content = findViewById<View>(android.R.id.content)
    content.setBackgroundResource(R.color.navy)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val area = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or
          WindowInsetsCompat.Type.displayCutout() or
          WindowInsetsCompat.Type.ime()
      )
      view.setPadding(area.left, area.top, area.right, area.bottom)
      WindowInsetsCompat.CONSUMED
    }
  }
}
